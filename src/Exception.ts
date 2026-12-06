import { Data } from 'effect';
import {
	type ExceptionHandlerReturn,
	type ExceptionHandlers,
	type ExtraHandlers,
	matchException,
} from './ExceptionMatch';

/**
 * Marks every exception. `Symbol.for` returns the same symbol in every copy of
 * this package (its CJS and ESM builds, or two installed versions), so an
 * exception from one copy is an `Exception` to another.
 */
const brand = Symbol.for('@primitivestack/domain/Exception');

/** Base of every `Exception`. It is not an `Error`, so it has no stack trace. */
abstract class ExceptionBase extends Data.Class<{ readonly message: string }> {
	/**
	 * Matches this exception by its `_tag`, with one handler per tag of its union.
	 */
	match<
		E extends ExceptionBase & { readonly _tag: string },
		H extends ExceptionHandlers<E>,
	>(this: E, handlers: H & ExtraHandlers<E, H>): ExceptionHandlerReturn<H> {
		return matchException<E, H>(this, handlers);
	}
}
Object.defineProperty(ExceptionBase.prototype, brand, { value: true });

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
	return Tagged as unknown as new <A extends ExceptionPayload<A>>(
		args: A,
	) => ExceptionBase & Readonly<A> & { readonly _tag: Tag };
}

/**
 * The payload fields: `message` is required, and `match` is reserved for the
 * `match` method every exception has.
 */
type ExceptionPayload<A> = { readonly message: string } & {
	readonly [Key in Extract<'match', keyof A>]: never;
};

Object.defineProperty(Exception, Symbol.hasInstance, {
	value: (value: unknown) =>
		typeof value === 'object' && value !== null && brand in value,
});

/** Any exception, whatever its tag. */
export type Exception = ExceptionBase & { readonly _tag: string };
