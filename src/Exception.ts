import { Data } from 'effect';

/** Base of every `Exception`. It is not an `Error`, so it has no stack trace. */
abstract class ExceptionBase extends Data.Class<{ readonly message: string }> {}

/**
 * An expected failure, such as invalid input, a refused action or a conflict:
 * `Data.TaggedError` without `Error`. Return it in a result; never throw it.
 *
 * `Exception('NotFound')<{ message: string; file: string }>` declares a class
 * whose `_tag` is `'NotFound'`. `message` is required.
 */
export function Exception<Tag extends string>(tag: Tag) {
	class Tagged extends ExceptionBase {
		readonly _tag = tag;
	}
	// SAFETY: Data.Class assigns the constructor argument to the instance, so it has A's fields.
	return Tagged as unknown as new <A extends { readonly message: string }>(
		args: A,
	) => ExceptionBase & Readonly<A> & { readonly _tag: Tag };
}
Object.defineProperty(Exception, Symbol.hasInstance, {
	value: (value: unknown) => value instanceof ExceptionBase,
});

/** Any exception, whatever its tag. */
export type Exception = ExceptionBase & { readonly _tag: string };
