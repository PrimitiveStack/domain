// oxlint-disable-next-line max-classes-per-file -- Test file defines multiple Exception subclasses.
import { pipe } from 'effect';
import { describe, expectTypeOf, it } from 'vitest';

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

const asFailure = (failure: Failure): Failure => failure;

describe('Exception.match', () => {
	it('fails to compile when a tag of the union has no handler', () => {
		const failure = asFailure(new UserNotFound({ message: 'x', userId: '1' }));

		// @ts-expect-error PasswordMismatch has no handler
		failure.match({ UserNotFound: () => 404 });
	});

	it('fails to compile when a handler names a tag outside the union', () => {
		const failure = asFailure(new UserNotFound({ message: 'x', userId: '1' }));

		failure.match({
			UserNotFound: () => 404,
			PasswordMismatch: () => 400,
			// @ts-expect-error Missing is not a tag of the union
			Missing: () => 500,
		});
	});

	it('narrows each handler parameter to the class of its tag', () => {
		const failure = asFailure(new UserNotFound({ message: 'x', userId: '1' }));

		const message = failure.match({
			UserNotFound: (e) => {
				expectTypeOf(e).toEqualTypeOf<UserNotFound>();
				return e.userId;
			},
			PasswordMismatch: (e) => {
				expectTypeOf(e).toEqualTypeOf<PasswordMismatch>();
				return e.field;
			},
		});

		expectTypeOf(message).toEqualTypeOf<string>();
	});

	it('returns the union of the handler return types', () => {
		const failure = asFailure(new UserNotFound({ message: 'x', userId: '1' }));

		const status = failure.match({
			UserNotFound: () => 404,
			PasswordMismatch: (e) => ({ code: 400, field: e.field }),
		});

		expectTypeOf(status).toEqualTypeOf<
			number | { code: number; field: string }
		>();
	});

	it('matches an instance of a single class with a handler for its tag', () => {
		const failure = new UserNotFound({ message: 'x', userId: '1' });

		expectTypeOf(
			failure.match({ UserNotFound: (e) => e.userId }),
		).toEqualTypeOf<string>();
	});
});

describe('matchException', () => {
	it('fails to compile when a tag of the union has no handler', () => {
		const failure = asFailure(new UserNotFound({ message: 'x', userId: '1' }));

		// @ts-expect-error PasswordMismatch has no handler
		matchException(failure, { UserNotFound: () => 404 });
	});

	it('fails to compile when a handler names a tag outside the union', () => {
		const failure = asFailure(new UserNotFound({ message: 'x', userId: '1' }));

		matchException(failure, {
			UserNotFound: () => 404,
			PasswordMismatch: () => 400,
			// @ts-expect-error Missing is not a tag of the union
			Missing: () => 500,
		});
	});

	it('returns the union of the handler return types', () => {
		const failure = asFailure(new UserNotFound({ message: 'x', userId: '1' }));

		const status = matchException(failure, {
			UserNotFound: () => 404,
			PasswordMismatch: (e) => ({ code: 400, field: e.field }),
		});

		expectTypeOf(status).toEqualTypeOf<
			number | { code: number; field: string }
		>();
	});

	it('matches data-last in a pipe, with the exception type taken from the pipe', () => {
		const failure = asFailure(new UserNotFound({ message: 'x', userId: '1' }));

		const message = pipe(
			failure,
			matchException({
				UserNotFound: (e) => e.userId,
				PasswordMismatch: (e) => e.field,
			}),
		);

		expectTypeOf(message).toEqualTypeOf<string>();
	});

	it('accepts a structurally tagged value that is not an Exception', () => {
		type PlainOrOther =
			| { readonly _tag: 'Plain'; readonly message: string }
			| { readonly _tag: 'Other' };
		const widen = (value: PlainOrOther): PlainOrOther => value;
		const plain = widen({ _tag: 'Plain', message: 'x' });

		const text = matchException(plain, {
			Plain: (e) => e.message,
			Other: () => 'other',
		});

		expectTypeOf(text).toEqualTypeOf<string>();
	});
});

describe('matchExceptionPartial', () => {
	it('returns the remaining exceptions in its type when there is no fallback', () => {
		const failure = asFailure(new UserNotFound({ message: 'x', userId: '1' }));

		const result = matchExceptionPartial(failure, {
			UserNotFound: (e) => e.userId,
		});

		expectTypeOf(result).toEqualTypeOf<string | PasswordMismatch>();
	});

	it('types the fallback parameter as the remaining exceptions, and returns both results', () => {
		const failure = asFailure(new UserNotFound({ message: 'x', userId: '1' }));

		const message = matchExceptionPartial(
			failure,
			{ UserNotFound: (e) => `No user ${e.userId}` },
			(other) => {
				expectTypeOf(other).toEqualTypeOf<PasswordMismatch>();
				return other.field.length;
			},
		);

		expectTypeOf(message).toEqualTypeOf<string | number>();
	});

	it('fails to compile when a handler names a tag outside the union', () => {
		const failure = asFailure(new UserNotFound({ message: 'x', userId: '1' }));

		matchExceptionPartial(failure, {
			UserNotFound: () => 404,
			// @ts-expect-error Missing is not a tag of the union
			Missing: () => 500,
		});
	});
});
