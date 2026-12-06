import {
	type Brand,
	Equal,
	type HKT,
	Option,
	Result,
	type Types,
} from 'effect';
import { Exception } from './Exception';

export type Primitive =
	| null
	| undefined
	| string
	| number
	| boolean
	| symbol
	| bigint;

type IsNever<T> = [T] extends [never] ? true : false;

/** Structural equality, present on every value object. */
export interface Equality {
	/**
	 * Compares this value object with `other` by structure: same keys, and
	 * every field equal according to `Equal.equals` from effect.
	 */
	equal(other: this): boolean;
}

/** Marks a value object: its brand plus structural `equal`. */
export interface ValueObject<Key extends string>
	extends Equality,
		Brand.Brand<Key> {}

/** The data held by a value object. */
export type Fields<T extends Primitive, E extends object> = Types.Simplify<
	Readonly<{ value: T } & E>
>;

/**
 * A branded domain value.
 *
 * - Without `E`, it is a primitive value: a branded `T`, compared with `===`.
 * - With `E`, it is a value object: an immutable record `{ value: T } & E`
 *   with an `equal` method that compares by structure.
 */
export type Value<
	Key extends string,
	T extends Primitive,
	E extends object = never,
> = IsNever<E> extends true
	? Brand.Branded<T, Key>
	: Fields<T, E> & ValueObject<Key>;

/** A value without its brand or `equal`: what a construct function returns. */
export type Unbranded<V extends Brand.Brand<any>> = V extends Equality
	? Types.Simplify<Omit<V, 'equal' | keyof Brand.Brand<any>>>
	: Brand.Brand.Unbranded<V>;

/** `F` holding a success `A` or a failure `E`. */
export type Kind<F extends HKT.TypeLambda, E, A> = HKT.Kind<
	F,
	never,
	never,
	E,
	A
>;

/** Tells `ValueBase.define` how to read and build a success-or-failure type `F`. */
export interface Adapter<F extends HKT.TypeLambda> {
	/** Builds a success. */
	succeed<A, E = never>(value: A): Kind<F, E, A>;
	/** Builds a failure. `F` without a failure value, such as `Option`, drops `error`. */
	fail<E, A = never>(error: E): Kind<F, E, A>;
	match<A, E, B>(
		self: Kind<F, E, A>,
		cases: {
			readonly onSuccess: (value: A) => B;
			/** `F` without a failure value, such as `Option`, passes `undefined`. */
			readonly onFailure: (error: E | undefined) => B;
		},
	): B;
}

const isException = (cause: unknown): cause is Exception =>
	cause instanceof Exception;

/** Thrown when constructing a value fails. `cause` is the construct function's failure. */
export class ValueError<E = unknown> extends Error {
	readonly _tag = 'ValueError';
	declare readonly cause: E;

	constructor(cause: E) {
		super(
			typeof cause === 'string'
				? cause
				: cause instanceof Error || isException(cause)
					? cause.message
					: 'Invalid value',
			{ cause },
		);
		this.name = 'ValueError';
	}
}

export interface ValueConstructor<F extends HKT.TypeLambda, V, I, Err> {
	/** Constructs the value. Throws `ValueError` on failure. */
	(input: I): V;
	/** Constructs the value without throwing. Fails with the construct function's own error. */
	result(input: I): Kind<F, Err, V>;
	/** Returns `true` when constructing from `input` succeeds. */
	is(input: I): boolean;
}

/** Instance type of a class made with `Class`. */
export type ValueClassInstance<
	Key extends string,
	T extends Primitive,
	E extends object,
> = Fields<T, E> & ValueObject<Key>;

export interface ValueClass<
	F extends HKT.TypeLambda,
	Key extends string,
	T extends Primitive,
	E extends object,
	I,
	Err,
> {
	/** Constructs a frozen instance. Throws `ValueError` on failure. */
	new (input: I): ValueClassInstance<Key, T, E>;
	/** Constructs an instance without throwing. Fails with the construct function's own error. */
	result<C>(this: new (input: I) => C, input: I): Kind<F, Err, C>;
	/** Returns `true` when constructing from `input` succeeds. */
	is(input: I): boolean;
}

const valueObjectPrototype: Equality = {
	equal(other) {
		return Equal.equals(this, other);
	},
};

const toValue = (data: unknown) =>
	typeof data === 'object' && data !== null
		? Object.freeze(Object.assign(Object.create(valueObjectPrototype), data))
		: data;

/** Marks constructor input that `Class.result` has already validated. */
const validated = Symbol('validated');

/**
 * Creates the `Value` API for a success-or-failure type `F`, such as
 * `Result`, `Either` or `Option`. Construct functions return `F`.
 */
function define<F extends HKT.TypeLambda>(adapter: Adapter<F>) {
	const read = <A, B>(
		outcome: unknown,
		onSuccess: (value: A) => B,
		onFailure: (error: unknown) => B,
	) =>
		adapter.match<A, unknown, B>(outcome as Kind<F, unknown, A>, {
			onSuccess,
			onFailure,
		});

	const fail = (error: unknown): never => {
		throw new ValueError(error);
	};

	/**
	 * Creates a constructor for a primitive value or a value object.
	 *
	 * Call it with the value type, then with the construct function:
	 * `make<Email>()((raw) => ...)`. The construct function validates and
	 * normalizes the input, and returns `F`. Annotate its parameter to accept
	 * a different input type; its failure type is inferred.
	 */
	function make<V extends Brand.Brand<any>>() {
		return <I = Unbranded<V>, Err = never>(
			construct: (input: I) => Kind<F, Err, Unbranded<V>>,
		): ValueConstructor<F, V, I, Err> =>
			Object.assign((input: I) => read(construct(input), toValue, fail) as V, {
				result: (input: I) =>
					read<unknown, Kind<F, Err, V>>(
						construct(input),
						(data) => adapter.succeed<V, Err>(toValue(data) as V),
						(error) => adapter.fail<Err, V>(error as Err),
					),
				is: (input: I) =>
					read(
						construct(input),
						() => true,
						() => false,
					),
			});
	}

	/**
	 * Creates a base class for a value object that needs methods.
	 *
	 * Call it with the brand, primitive and extra fields, then with the
	 * construct function: `Class<'Money', number, { currency: string }>()(...)`.
	 * Instances are frozen at the end of the base constructor, so subclasses
	 * must not declare instance fields. Use getters and methods instead.
	 */
	function Class<
		Key extends string,
		T extends Primitive,
		E extends object = Record<never, never>,
	>() {
		return <I = Fields<T, E>, Err = never>(
			construct: (input: I) => Kind<F, Err, Fields<T, E>>,
		): ValueClass<F, Key, T, E, I, Err> =>
			class {
				constructor(input: I) {
					const data =
						typeof input === 'object' && input !== null && validated in input
							? input[validated]
							: read(construct(input), (value) => value, fail);
					Object.assign(this, data);
					Object.freeze(this);
				}

				static result(input: I) {
					return read(
						construct(input),
						(data) => adapter.succeed(new this({ [validated]: data } as I)),
						(error) => adapter.fail(error),
					);
				}

				static is(input: I) {
					return read(
						construct(input),
						() => true,
						() => false,
					);
				}

				equal(other: unknown) {
					return Equal.equals(this, other);
				}
			} as unknown as ValueClass<F, Key, T, E, I, Err>;
	}

	return {
		make,
		Class,
		/**
		 * Compares two values of the same type: primitives by value, value
		 * objects by structure. Uses `Equal.equals` from effect.
		 */
		equals: <V extends Brand.Brand<any>>(a: V, b: V): boolean =>
			Equal.equals(a, b),
	};
}

export const ValueBase = { define };

const resultAdapter: Adapter<Result.ResultTypeLambda> = {
	succeed: Result.succeed,
	fail: Result.fail,
	match: (self, cases) => Result.match(self, cases),
};

const optionAdapter: Adapter<Option.OptionTypeLambda> = {
	succeed: Option.some,
	fail: () => Option.none(),
	match: (self, { onSuccess, onFailure }) =>
		Option.isSome(self) ? onSuccess(self.value) : onFailure(undefined),
};

/** Adapters for effect's own success-or-failure types. */
export const adapters = { result: resultAdapter, option: optionAdapter };
