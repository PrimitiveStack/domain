// oxlint-disable-next-line max-classes-per-file -- Type test file defines multiple Value.Class subclasses.
import { err, ok } from '@primitivestack/core';
import type { Result as CoreResult } from '@primitivestack/core';
import { Option, Result } from 'effect';
import type { Brand } from 'effect';
import { describe, expectTypeOf, it } from 'vitest';

import { adapters, ValueBase, ValueError } from './Value';
import { Value } from './Value.fixtures';

type Email = Value<'Email', string>;
const Email = Value.make<Email>()((value) =>
	value.includes('@') ? ok(value.toLowerCase()) : err('Invalid email'),
);

type Password = Value<'Password', string, { encrypted: boolean }>;
const Password = Value.make<Password>()(
	({ value, encrypted }: { value: string; encrypted?: boolean }) =>
		ok({ value, encrypted: encrypted ?? false }),
);

type Token = Value<'Token', string, { encrypted: boolean }>;
const Token = Value.make<Token>()((input) => ok(input));

describe('primitive value', () => {
	it('is a branded primitive', () => {
		expectTypeOf<Email>().toEqualTypeOf<string & Brand.Brand<'Email'>>();
		expectTypeOf(Email('a@b.com')).toEqualTypeOf<Email>();
	});

	it('is assignable to its primitive but not the other way', () => {
		expectTypeOf<Email>().toExtend<string>();
		expectTypeOf<string>().not.toExtend<Email>();
	});

	it('passes the primitive to the construct function by default', () => {
		Value.make<Email>()((value) => {
			expectTypeOf(value).toEqualTypeOf<string>();
			return ok(value);
		});
	});

	it('requires the construct function to return the primitive', () => {
		// @ts-expect-error a number is not a string
		Value.make<Email>()(() => ok(1));
	});

	it('has no equal method', () => {
		expectTypeOf<Email>().not.toHaveProperty('equal');
	});

	it('returns the adapter type with the inferred failure type', () => {
		expectTypeOf(Email.result('a')).toEqualTypeOf<CoreResult<Email, string>>();
		expectTypeOf(Email.is('a')).toEqualTypeOf<boolean>();
	});

	it('keeps a structured failure type', () => {
		type Radius = Value<'Radius', number>;
		const Radius = Value.make<Radius>()((km) =>
			km >= 1 ? ok(km) : err({ _tag: 'OutOfRange' as const, km }),
		);

		expectTypeOf(Radius.result(1)).toEqualTypeOf<
			CoreResult<Radius, { _tag: 'OutOfRange'; km: number }>
		>();
	});

	it('has never as the failure type when construct never fails', () => {
		// oxlint-disable-next-line typescript/unbound-method -- Only inspecting the return type via expectTypeOf.
		expectTypeOf(Token.result).returns.toEqualTypeOf<CoreResult<Token>>();
	});
});

describe('value object', () => {
	it('takes the annotated input type, which may differ from the output', () => {
		expectTypeOf(Password).parameter(0).toEqualTypeOf<{
			value: string;
			encrypted?: boolean;
		}>();
		expectTypeOf(Password({ value: 'x' }).encrypted).toEqualTypeOf<boolean>();
	});

	it('takes the output fields when the parameter is not annotated', () => {
		expectTypeOf(Token).parameter(0).toEqualTypeOf<{
			readonly value: string;
			readonly encrypted: boolean;
		}>();
	});

	it('requires the construct function to return every output field', () => {
		Value.make<Password>()(
			// @ts-expect-error encrypted is missing from the output
			({ value }: { value: string }) => ok({ value }),
		);
	});

	it('requires the construct function to return the defined type', () => {
		// @ts-expect-error a plain object is not a Result
		Value.make<Token>()((input) => input);
	});

	it('requires value', () => {
		// @ts-expect-error value is required
		Password({ encrypted: true });
	});

	it('has readonly fields', () => {
		const password = Password({ value: 'my-secure-password' });

		// @ts-expect-error fields are readonly
		password.value = 'other';
	});

	it('accepts only the same brand in equal', () => {
		const password = Password({ value: 'my-secure-password' });

		expectTypeOf(password.equal(password)).toEqualTypeOf<boolean>();
		// @ts-expect-error a Token is not a Password
		password.equal(Token({ value: 'x', encrypted: false }));
	});

	it('is not assignable from a plain record', () => {
		expectTypeOf<{
			value: string;
			encrypted: boolean;
		}>().not.toExtend<Password>();
	});
});

describe('equals', () => {
	it('accepts only values of the same type', () => {
		const password = Password({ value: 'x' });
		const token = Token({ value: 'x', encrypted: false });

		// @ts-expect-error a Token is not a Password
		Value.equals(password, token);
	});
});

describe('Class', () => {
	class Secret extends Value.Class<'Secret', string, { encrypted: boolean }>()(
		({ value, encrypted }: { value: string; encrypted?: boolean }) =>
			value.length < 12
				? err('too short' as const)
				: ok({ value, encrypted: encrypted ?? false }),
	) {
		get isEncrypted() {
			return this.encrypted;
		}
	}

	class ApiKey extends Value.Class<'ApiKey', string>()((input) => ok(input)) {}

	it('takes the annotated input type in the constructor', () => {
		expectTypeOf(Secret).constructorParameters.toEqualTypeOf<
			[{ value: string; encrypted?: boolean }]
		>();
	});

	it('takes the output fields when the parameter is not annotated', () => {
		expectTypeOf(ApiKey).constructorParameters.toEqualTypeOf<
			[{ readonly value: string }]
		>();
	});

	it('exposes output fields and subclass members', () => {
		const instance = new Secret({ value: 'my-secure-password' });

		expectTypeOf(instance.encrypted).toEqualTypeOf<boolean>();
		expectTypeOf(instance.isEncrypted).toEqualTypeOf<boolean>();
	});

	it('returns the subclass and the inferred failure type from result', () => {
		expectTypeOf(Secret.result({ value: 'x' })).toEqualTypeOf<
			CoreResult<Secret, 'too short'>
		>();
		expectTypeOf(Secret.is({ value: 'x' })).toEqualTypeOf<boolean>();
	});

	it('accepts only the same class in equal', () => {
		const instance = new Secret({ value: 'my-secure-password' });

		// @ts-expect-error an ApiKey is not a Secret
		// oxlint-disable-next-line typescript/no-unsafe-class-instance-assignment -- Intentional @ts-expect-error type test.
		instance.equal(new ApiKey({ value: 'x' }));
	});
});

describe('ValueError', () => {
	it('types its cause', () => {
		expectTypeOf(new ValueError('x').cause).toEqualTypeOf<string>();
	});
});

describe('effect adapters', () => {
	it('makes construct functions return effect Result', () => {
		const EffectValue = ValueBase.define(adapters.result);
		const EffectEmail = EffectValue.make<Email>()((value) =>
			value.includes('@') ? Result.succeed(value) : Result.fail('bad' as const),
		);

		expectTypeOf(EffectEmail.result('a')).toEqualTypeOf<
			Result.Result<Email, 'bad'>
		>();
		// @ts-expect-error a core Ok is not an effect Result
		EffectValue.make<Email>()((value) => ok(value));
	});

	it('makes construct functions return effect Option', () => {
		const OptionValue = ValueBase.define(adapters.option);
		const OptionEmail = OptionValue.make<Email>()((value) =>
			Option.some(value),
		);

		OptionValue.make<Email>()(() => Option.none());
		expectTypeOf(OptionEmail.result('a')).toEqualTypeOf<Option.Option<Email>>();
	});
});
