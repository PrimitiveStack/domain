import {
	type Brand,
	Equal,
	type HKT,
	Option,
	Result,
	type Types,
} from 'effect';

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

/**
 * What a constructor accepts. Without `In`, it is the unbranded value. With
 * `In`, a value object accepts `{ value } & In` instead of its own fields.
 */
export type Input<
	V extends Brand.Brand<any>,
	In extends object = never,
> = IsNever<In> extends true
	? Unbranded<V>
	: V extends { readonly value: infer T }
		? Types.Simplify<Readonly<{ value: T } & In>>
		: never;

/** `F` applied to a success type `A`, with any failure type. */
export type Outcome<F extends HKT.TypeLambda, A> = HKT.Kind<
	F,
	never,
	never,
	unknown,
	A
>;

/** Tells `ValueBase.define` how to read a success-or-failure type `F`. */
export interface Adapter<F extends HKT.TypeLambda> {
	match<A, E, B>(
		self: HKT.Kind<F, never, never, E, A>,
		cases: {
			readonly onSuccess: (value: A) => B;
			/** `F` without a failure value, such as `Option`, passes `undefined`. */
			readonly onFailure: (error: E | undefined) => B;
		},
	): B;
}

/** Thrown or returned when a construct function returns a failure. */
export class ValueError extends Error {
	readonly _tag = 'ValueError';

	/** `cause` is the failure value the construct function returned. */
	constructor(cause: unknown) {
		super(
			typeof cause === 'string'
				? cause
				: cause instanceof Error
					? cause.message
					: 'Invalid value',
			{ cause },
		);
		this.name = 'ValueError';
	}
}

export interface ValueConstructor<V, I> {
	/** Constructs the value. Throws `ValueError` on failure. */
	(input: I): V;
	option(input: I): Option.Option<V>;
	result(input: I): Result.Result<V, ValueError>;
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
	Key extends string,
	T extends Primitive,
	E extends object,
	In extends object,
> {
	/** Constructs a frozen instance. Throws `ValueError` on failure. */
	new (input: Fields<T, In>): ValueClassInstance<Key, T, E>;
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

/**
 * Creates the `Value` API for a success-or-failure type `F`, such as
 * `Result`, `Either` or `Option`. Construct functions return `F`.
 */
function define<F extends HKT.TypeLambda>(adapter: Adapter<F>) {
	const run = (outcome: unknown): Result.Result<unknown, ValueError> =>
		adapter.match<unknown, unknown, Result.Result<unknown, ValueError>>(
			outcome as HKT.Kind<F, never, never, unknown, unknown>,
			{
				onSuccess: (value) => Result.succeed(value),
				onFailure: (error) => Result.fail(new ValueError(error)),
			},
		);

	/**
	 * Creates a constructor for a primitive value or a value object.
	 * `construct` validates and normalizes the input, and returns `F`.
	 */
	function make<V extends Brand.Brand<any>, In extends object = never>(
		construct: (input: Input<V, In>) => Outcome<F, Unbranded<V>>,
	): ValueConstructor<V, Input<V, In>> {
		const result = (input: Input<V, In>) =>
			Result.map(run(construct(input)), toValue) as Result.Result<
				V,
				ValueError
			>;

		return Object.assign(
			(input: Input<V, In>) => {
				const outcome = result(input);
				if (Result.isFailure(outcome)) throw outcome.failure;
				return outcome.success;
			},
			{
				option: (input: Input<V, In>) => Result.getSuccess(result(input)),
				result,
				is: (input: Input<V, In>) => Result.isSuccess(result(input)),
			},
		);
	}

	/**
	 * Creates a base class for a value object that needs methods.
	 *
	 * Instances are frozen at the end of the base constructor, so subclasses
	 * must not declare instance fields. Use getters and methods instead.
	 */
	function Class<
		Key extends string,
		T extends Primitive,
		E extends object = Record<never, never>,
		In extends object = E,
	>(
		construct: (input: Fields<T, In>) => Outcome<F, Fields<T, E>>,
	): ValueClass<Key, T, E, In> {
		return class {
			constructor(input: Fields<T, In>) {
				const outcome = run(construct(input));
				if (Result.isFailure(outcome)) throw outcome.failure;
				Object.assign(this, outcome.success);
				Object.freeze(this);
			}

			equal(other: unknown) {
				return Equal.equals(this, other);
			}
		} as unknown as ValueClass<Key, T, E, In>;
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
	match: (self, cases) => Result.match(self, cases),
};

const optionAdapter: Adapter<Option.OptionTypeLambda> = {
	match: (self, { onSuccess, onFailure }) =>
		Option.isSome(self) ? onSuccess(self.value) : onFailure(undefined),
};

/** Adapters for effect's own success-or-failure types. */
export const adapters = { result: resultAdapter, option: optionAdapter };
