import { describe, expectTypeOf, it } from 'vitest';
import { Exception } from './Exception';

class NotFound extends Exception('NotFound')<{
	message: string;
	file: string;
}> {}

class Missing extends Exception('Missing')<{
	message: string;
	file: string;
}> {}

class InvalidRadius extends Exception('InvalidRadius')<{
	message: string;
	km: number;
}> {}

type Failure = NotFound | InvalidRadius;

describe('Exception', () => {
	it('requires message in the payload', () => {
		// @ts-expect-error message is required
		new NotFound({ file: 'a.txt' });
	});

	it('requires message in the declared fields, and not as an optional field', () => {
		const Forgot = Exception('Forgot');
		// @ts-expect-error message is required
		const WithoutMessage = Forgot<{ file: string }>;
		// @ts-expect-error message is not optional
		const OptionalMessage = Forgot<{ message?: string; file: string }>;

		void WithoutMessage;
		void OptionalMessage;
	});

	it('rejects a payload field called match, which every exception uses for its match method', () => {
		const Clashing = Exception('Clashing');
		// @ts-expect-error match is reserved for the match method
		const WithMatch = Clashing<{ message: string; match: number }>;
		void WithMatch;
	});

	it('exposes the declared fields and the tag', () => {
		const failure = new NotFound({ message: 'No such file', file: 'a.txt' });

		expectTypeOf(failure.file).toEqualTypeOf<string>();
		expectTypeOf(failure._tag).toEqualTypeOf<'NotFound'>();
	});

	it('keeps classes with the same fields apart by tag', () => {
		expectTypeOf<NotFound>().not.toExtend<Missing>();
		expectTypeOf<Missing>().not.toExtend<NotFound>();
	});

	it('narrows each class in a switch on _tag, and the switch is exhaustive', () => {
		const describeFailure = (failure: Failure): string => {
			switch (failure._tag) {
				case 'NotFound':
					expectTypeOf(failure).toEqualTypeOf<NotFound>();
					return failure.file;
				case 'InvalidRadius':
					expectTypeOf(failure).toEqualTypeOf<InvalidRadius>();
					return `${failure.km} km`;
				default:
					return failure satisfies never;
			}
		};

		expectTypeOf(describeFailure).returns.toEqualTypeOf<string>();
	});

	it('fails to compile a switch that misses a case', () => {
		const missingCase = (failure: Failure): string => {
			switch (failure._tag) {
				case 'NotFound':
					return failure.file;
				default:
					// @ts-expect-error InvalidRadius is not handled
					return failure satisfies never;
			}
		};

		expectTypeOf(missingCase).returns.toEqualTypeOf<string>();
	});

	it('is a type that every exception extends, and a plain object is not', () => {
		expectTypeOf<NotFound>().toExtend<Exception>();
		expectTypeOf<InvalidRadius>().toExtend<Exception>();
		expectTypeOf<{
			readonly _tag: 'NotFound';
			readonly message: string;
		}>().not.toExtend<Exception>();
	});
});
