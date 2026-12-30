// oxlint-disable-next-line max-classes-per-file -- Test file defines multiple Exception subclasses.
import { Equal } from 'effect';
import { describe, expect, it, vi } from 'vitest';

import { Exception } from './Exception';
import * as domain from './index';

class NotFound extends Exception('NotFound')<{
	message: string;
	file: string;
}> {}

class InvalidRadius extends Exception('InvalidRadius')<{
	message: string;
	km: number;
}> {
	constructor(km: number) {
		super({
			km,
			message: `The radius is a whole number of km from 1 to 200: ${km}.`,
		});
	}
}

describe('Exception', () => {
	it('is not an Error, so it has no stack trace', () => {
		const failure = new NotFound({ message: 'No such file', file: 'a.txt' });

		expect(failure instanceof Error).toBe(false);
		expect('stack' in failure).toBe(false);
	});

	it('is an instance of Exception and of its own class', () => {
		const failure = new NotFound({ message: 'No such file', file: 'a.txt' });

		expect(failure instanceof Exception).toBe(true);
		expect(failure instanceof NotFound).toBe(true);
	});

	it('does not treat a plain object as an Exception', () => {
		const plain = { _tag: 'NotFound', message: 'No such file' };

		expect(plain instanceof Exception).toBe(false);
	});

	it('compares by structure', () => {
		expect(Equal.equals(new InvalidRadius(300), new InvalidRadius(300))).toBe(
			true,
		);
		expect(Equal.equals(new InvalidRadius(300), new InvalidRadius(301))).toBe(
			false,
		);
	});

	it('keeps the message and the fields', () => {
		const failure = new NotFound({ message: 'No such file', file: 'a.txt' });

		expect(failure.message).toBe('No such file');
		expect(failure.file).toBe('a.txt');
	});

	it('takes the tag from the string, not from the class name', () => {
		class Renamed extends Exception('NotFound')<{ message: string }> {}

		expect(new Renamed({ message: 'No such file' })._tag).toBe('NotFound');
	});

	it('dispatches on _tag to the fields of each class', () => {
		const describeFailure = (failure: NotFound | InvalidRadius): string => {
			switch (failure._tag) {
				case 'NotFound': {
					return failure.file;
				}
				case 'InvalidRadius': {
					return `${failure.km} km`;
				}
				default: {
					return failure satisfies never;
				}
			}
		};

		expect(describeFailure(new NotFound({ message: 'x', file: 'a.txt' }))).toBe(
			'a.txt',
		);
		expect(describeFailure(new InvalidRadius(300))).toBe('300 km');
	});
});

describe('two copies of the package', () => {
	// A process can load the package twice, for example its CJS and its ESM build.
	it("recognise each other's exceptions", async () => {
		const first = await import('./Exception');
		vi.resetModules();
		const second = await import('./Exception');
		expect(second.Exception).not.toBe(first.Exception);

		class FromFirst extends first.Exception('FromFirst')<{ message: string }> {}
		class FromSecond extends second.Exception('FromSecond')<{
			message: string;
		}> {}

		expect(new FromFirst({ message: 'a' }) instanceof second.Exception).toBe(
			true,
		);
		expect(new FromSecond({ message: 'b' }) instanceof first.Exception).toBe(
			true,
		);
		expect({ _tag: 'X', message: 'c' } instanceof second.Exception).toBe(false);
	});
});

describe('package entry', () => {
	it('exports Exception', () => {
		expect(domain.Exception).toBe(Exception);
	});
});
