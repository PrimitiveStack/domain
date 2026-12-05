// A Value defined from @primitivestack/core's Result, the way a project would.
import { err, ok, type Result } from '@primitivestack/core';
import type { HKT } from 'effect';
import { type Primitive, type Value as ValueType, ValueBase } from './Value';

export interface ResultLambda extends HKT.TypeLambda {
	readonly type: Result<this['Target'], this['Out1']>;
}

export const Value = ValueBase.define<ResultLambda>({
	succeed: ok,
	fail: err,
	match: (result, { onSuccess, onFailure }) =>
		result.isOk ? onSuccess(result.value) : onFailure(result.error),
});

export type Value<
	Key extends string,
	T extends Primitive,
	E extends object = never,
> = ValueType<Key, T, E>;
