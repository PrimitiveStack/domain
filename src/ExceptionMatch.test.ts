import { describe, expect, it } from 'vitest';
import * as domain from './index';
import { Exception } from './Exception';
import { matchException, matchExceptionPartial } from './ExceptionMatch';

class UserNotFound extends Exception('UserNotFound')<{
	message: string;
	userId: string;
}> {}

class PasswordMismatch extends Exception('PasswordMismatch')<{
	message: string;
	field: string;
}> {}

type Failure = UserNotFound | PasswordMismatch;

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
		const failure = new PasswordMismatch({
			message: 'Passwords differ',
			field: 'password',
		}) as Failure;

		const status = matchException(failure, {
			UserNotFound: () => 404,
			PasswordMismatch: (e) => ({ code: 400, field: e.field }),
		});

		expect(status).toEqual({ code: 400, field: 'password' });
	});

	it('returns a function for the exception when called without one', () => {
		const failure = new UserNotFound({
			message: 'No user',
			userId: 'u1',
		}) as Failure;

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
		const failure = new UserNotFound({
			message: 'No user',
			userId: 'u1',
		}) as Failure;

		const thrown = thrownBy(() =>
			matchException(failure, {
				UserNotFound: () => {
					throw refusal;
				},
				PasswordMismatch: () => 400,
			}),
		);

		expect(thrown).toBe(refusal);
	});
	it('does not call an inherited handler when no own handler exists', () => {
		// A JavaScript caller or a type escape can pass handlers without the tag.
		const handlers = Object.create({ toString: () => 'inherited' });

		expect(() =>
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
		const failure = new UserNotFound({
			message: 'No user',
			userId: 'u1',
		}) as Failure;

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
					throw refusal;
				},
			}),
		);

		expect(thrown).toBe(refusal);
	});
});

describe('matchExceptionPartial', () => {
	it('calls the handler for a handled tag', () => {
		const failure = new UserNotFound({
			message: 'No user',
			userId: 'u1',
		}) as Failure;

		const message = matchExceptionPartial(failure, {
			UserNotFound: (e) => `No user ${e.userId}`,
		});

		expect(message).toBe('No user u1');
	});

	it('returns an unhandled exception unchanged, by identity', () => {
		const failure = new PasswordMismatch({
			message: 'Passwords differ',
			field: 'password',
		}) as Failure;

		const result = matchExceptionPartial(failure, {
			UserNotFound: () => 404,
		});

		expect(result).toBe(failure);
	});

	it('hands an unhandled exception to the fallback', () => {
		const failure = new PasswordMismatch({
			message: 'Passwords differ',
			field: 'password',
		}) as Failure;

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
