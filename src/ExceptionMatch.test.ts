// oxlint-disable-next-line max-classes-per-file -- Test file defines multiple Exception subclasses.
import { describe, expect, it } from 'vitest';

import { Exception } from './Exception';
import { matchException, matchExceptionPartial } from './ExceptionMatch';
import * as domain from './index';

class UserNotFound extends Exception('UserNotFound')<{
	message: string;
	userId: string;
}> {}

class PasswordMismatch extends Exception('PasswordMismatch')<{
	message: string;
	field: string;
}> {}

type Failure = UserNotFound | PasswordMismatch;

const asFailure = (failure: Failure): Failure => failure;

/** The value a call throws, or `undefined` when it returns normally. */
const thrownBy = (run: () => unknown): unknown => {
	try {
		run();
		return undefined;
	} catch (error) {
		return error;
	}
};

describe('matchException', () => {
	it('calls the handler for the exception tag, with that exception', () => {
		const failure = asFailure(
			new PasswordMismatch({
				message: 'Passwords differ',
				field: 'password',
			}),
		);

		const status = matchException(failure, {
			UserNotFound: () => 404,
			PasswordMismatch: (e) => ({ code: 400, field: e.field }),
		});

		expect(status).toEqual({ code: 400, field: 'password' });
	});

	it('returns a function for the exception when called without one', () => {
		const failure = asFailure(
			new UserNotFound({
				message: 'No user',
				userId: 'u1',
			}),
		);

		const message: (exception: Failure) => string = matchException({
			UserNotFound: (e) => `No user ${e.userId}`,
			PasswordMismatch: (e) => e.field,
		});

		expect(message(failure)).toBe('No user u1');
	});

	it('matches a structurally tagged value that is not an Exception', () => {
		const plain = { _tag: 'Plain', message: 'Plain failure' } as const;

		expect(matchException(plain, { Plain: (e) => e.message })).toBe(
			'Plain failure',
		);
	});

	it('lets a throwing handler propagate its error unchanged', () => {
		const refusal = { status: 400 };
		const failure = asFailure(
			new UserNotFound({
				message: 'No user',
				userId: 'u1',
			}),
		);

		const thrown = thrownBy(() =>
			matchException(failure, {
				UserNotFound: () => {
					// oxlint-disable-next-line typescript/only-throw-error -- Verifies non-Error thrown values propagate unchanged.
					throw refusal;
				},
				PasswordMismatch: () => 400,
			}),
		);

		expect(thrown).toBe(refusal);
	});
	it('does not call an inherited handler when no own handler exists', () => {
		// A JavaScript caller or a type escape can pass handlers without the tag.
		// oxlint-disable-next-line typescript/no-unsafe-assignment -- Intentionally creates an object with inherited toString to verify own-property check.
		const handlers = Object.create({ toString: () => 'inherited' });

		expect(() =>
			// oxlint-disable-next-line typescript/consistent-type-assertions, typescript/no-unsafe-type-assertion -- Deliberately bypasses types to test own-property check.
			matchException({ _tag: 'toString' }, handlers as never),
		).toThrow(TypeError);
	});
});

describe('Exception.match', () => {
	it('matches an instance of one class by its tag', () => {
		const failure = new UserNotFound({ message: 'No user', userId: 'u1' });

		expect(failure.match({ UserNotFound: (e) => `No user ${e.userId}` })).toBe(
			'No user u1',
		);
	});

	it('matches a union of classes with one handler per tag', () => {
		const failure = asFailure(
			new UserNotFound({
				message: 'No user',
				userId: 'u1',
			}),
		);

		expect(
			failure.match({ UserNotFound: () => 404, PasswordMismatch: () => 400 }),
		).toBe(404);
	});

	it('lets a throwing handler propagate its error unchanged', () => {
		const refusal = { status: 404 };
		const failure = new UserNotFound({ message: 'No user', userId: 'u1' });

		const thrown = thrownBy(() =>
			failure.match({
				UserNotFound: () => {
					// oxlint-disable-next-line typescript/only-throw-error -- Verifies non-Error thrown values propagate unchanged.
					throw refusal;
				},
			}),
		);

		expect(thrown).toBe(refusal);
	});
});

describe('matchExceptionPartial', () => {
	it('calls the handler for a handled tag', () => {
		const failure = asFailure(
			new UserNotFound({
				message: 'No user',
				userId: 'u1',
			}),
		);

		const message = matchExceptionPartial(failure, {
			UserNotFound: (e) => `No user ${e.userId}`,
		});

		expect(message).toBe('No user u1');
	});

	it('returns an unhandled exception unchanged, by identity', () => {
		const failure = asFailure(
			new PasswordMismatch({
				message: 'Passwords differ',
				field: 'password',
			}),
		);

		const result = matchExceptionPartial(failure, {
			UserNotFound: () => 404,
		});

		expect(result).toBe(failure);
	});

	it('hands an unhandled exception to the fallback', () => {
		const failure = asFailure(
			new PasswordMismatch({
				message: 'Passwords differ',
				field: 'password',
			}),
		);

		const message = matchExceptionPartial(
			failure,
			{ UserNotFound: (e) => `No user ${e.userId}` },
			(other) => `Unexpected failure: ${other.message}`,
		);

		expect(message).toBe('Unexpected failure: Passwords differ');
	});

	it('does not call an inherited Object property for a tag with its name', () => {
		class ToString extends Exception('toString')<{ message: string }> {}
		const failure = new ToString({ message: 'x' });

		expect(matchExceptionPartial(failure, {})).toBe(failure);
	});
});

describe('package entry', () => {
	it('exports matchException and matchExceptionPartial', () => {
		expect(domain.matchException).toBe(matchException);
		expect(domain.matchExceptionPartial).toBe(matchExceptionPartial);
	});
});
