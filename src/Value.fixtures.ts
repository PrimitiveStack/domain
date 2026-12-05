// A user-defined Result, and a Value defined from it, the way a project would.
import type { HKT } from 'effect';
import { type Primitive, type Value as ValueType, ValueBase } from './Value';

export class Ok<T, E = never> {
	declare readonly phantomError?: E;
	readonly isOk = true;
	constructor(readonly value: T) {}
}

export class Err<T, E> {
	declare readonly phantomValue?: T;
	readonly isOk = false;
	constructor(readonly error: E) {}
}

export type Result<T, E> = Ok<T, E> | Err<T, E>;

export const ok = <T>(value: T) => new Ok(value);
export const err = <E>(error: E) => new Err<never, E>(error);

export interface ResultLambda extends HKT.TypeLambda {
	readonly type: Result<this['Target'], this['Out1']>;
}

export const Value = ValueBase.define<ResultLambda>({
	match: (result, { onSuccess, onFailure }) =>
		result.isOk ? onSuccess(result.value) : onFailure(result.error),
});

export type Value<
	Key extends string,
	T extends Primitive,
	E extends object = never,
> = ValueType<Key, T, E>;
