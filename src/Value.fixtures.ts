import type { Result } from '@primitivestack/core';
import type { HKT } from 'effect';

import { adapters, ValueBase } from './Value';
import type { Primitive, Value as ValueType } from './Value';

export interface ResultLambda extends HKT.TypeLambda {
	readonly type: Result<this['Target'], this['Out1']>;
}

export const Value = ValueBase.define<ResultLambda>(adapters.coreResult);

export type Value<
	Key extends string,
	T extends Primitive,
	E extends object = never,
> = ValueType<Key, T, E>;
