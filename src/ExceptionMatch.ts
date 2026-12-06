/** Any value with a `_tag`: an `Exception`, or a structurally tagged value. */
export type TaggedLike = { readonly _tag: string };

/**
 * One handler per tag of `E`. Each handler receives the member of `E` with that tag.
 */
export type ExceptionHandlers<E extends TaggedLike> = {
	readonly [Tag in E['_tag']]: (
		exception: Extract<E, { readonly _tag: Tag }>,
	) => unknown;
};

/** Rejects, as `never`, a key of `H` that is not a tag of `E`. */
export type ExtraHandlers<E extends TaggedLike, H> = {
	readonly [Key in Exclude<keyof H, E['_tag']>]: never;
};

/** The union of the return types of the handlers in `H`. */
export type ExceptionHandlerReturn<H> = {
	[Key in keyof H]: H[Key] extends (...args: never[]) => infer R ? R : never;
}[keyof H];

/** The members of `E` whose tag no handler in `H` covers. */
export type UnhandledException<E extends TaggedLike, H> = Extract<
	E,
	{ readonly _tag: Exclude<E['_tag'], keyof H> }
>;

const dispatch = (
	exception: TaggedLike,
	handlers: ExceptionHandlers<TaggedLike>,
): unknown => {
	// The types require a handler per tag; only a JavaScript caller or a type
	// escape reaches here without one, so an inherited property must not answer.
	if (!Object.hasOwn(handlers, exception._tag)) {
		throw new TypeError(
			`No handler for the exception tag "${exception._tag}".`,
		);
	}
	return handlers[exception._tag](exception);
};

const matchWith =
	(handlers: ExceptionHandlers<TaggedLike>) => (exception: TaggedLike) =>
		dispatch(exception, handlers);

/**
 * Matches `exception` with the handler for its `_tag`. Handlers must cover
 * every tag of `E`; a handler for any other tag is a compile error.
 *
 * Without `exception`, returns a function for a pipe or `map`. The exception
 * type comes from that context, such as `pipe(exception, matchException({...}))`
 * or a `const` with a function type annotation.
 */
export function matchException<
	E extends TaggedLike,
	H extends ExceptionHandlers<E>,
>(exception: E, handlers: H & ExtraHandlers<E, H>): ExceptionHandlerReturn<H>;
export function matchException<
	E extends TaggedLike,
	H extends ExceptionHandlers<E>,
>(
	handlers: H & ExtraHandlers<E, H>,
): (exception: E) => ExceptionHandlerReturn<H>;
export function matchException(
	...args:
		| [TaggedLike, ExceptionHandlers<TaggedLike>]
		| [ExceptionHandlers<TaggedLike>]
): unknown {
	return args.length === 2 ? dispatch(args[0], args[1]) : matchWith(args[0]);
}

/**
 * Matches `exception` with the handler for its `_tag`, when `handlers` has one.
 * Otherwise, returns the exception unchanged, or the result of `fallback` if
 * one is given. `fallback` receives the exceptions that no handler covers.
 */
export function matchExceptionPartial<
	E extends TaggedLike,
	H extends Partial<ExceptionHandlers<E>>,
>(
	exception: E,
	handlers: H & ExtraHandlers<E, H>,
): ExceptionHandlerReturn<H> | UnhandledException<E, H>;
export function matchExceptionPartial<
	E extends TaggedLike,
	H extends Partial<ExceptionHandlers<E>>,
	R,
>(
	exception: E,
	handlers: H & ExtraHandlers<E, H>,
	fallback: (exception: UnhandledException<E, H>) => R,
): ExceptionHandlerReturn<H> | R;
export function matchExceptionPartial(
	exception: TaggedLike,
	handlers: ExceptionHandlers<TaggedLike>,
	fallback?: (exception: TaggedLike) => unknown,
): unknown {
	return Object.hasOwn(handlers, exception._tag)
		? dispatch(exception, handlers)
		: fallback
			? fallback(exception)
			: exception;
}
