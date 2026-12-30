import { adapters, ValueBase } from './Value';
import type { Primitive, Value as ValueType } from './Value';

export const Value = ValueBase.define(adapters.coreResult);

export type Value<
	Key extends string,
	T extends Primitive,
	E extends object = never,
> = ValueType<Key, T, E>;
