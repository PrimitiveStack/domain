import { type Brand, Option, Result } from 'effect';
import { describe, expectTypeOf, it } from 'vitest';
import { adapters, type ValueError, ValueBase } from './Value';
import { err, ok, type Result as CoreResult } from '@primitivestack/core';
import { Value } from './Value.fixtures';

type Email = Value<'Email', string>;
const Email = Value.make<Email>((value) => ok(value.toLowerCase()));

type Password = Value<'Password', string, { encrypted: boolean }>;
const Password = Value.make<Password, { encrypted?: boolean }>(
	({ value, encrypted }) => ok({ value, encrypted: encrypted ?? false }),
);

type Token = Value<'Token', string, { encrypted: boolean }>;
const Token = Value.make<Token>((input) => ok(input));

describe('primitive value', () => {
	it('is a branded primitive', () => {
		expectTypeOf<Email>().toEqualTypeOf<string & Brand.Brand<'Email'>>();
		expectTypeOf(Email('a@b.com')).toEqualTypeOf<Email>();
	});

	it('is assignable to its primitive but not the other way', () => {
		expectTypeOf<Email>().toExtend<string>();
		expectTypeOf<string>().not.toExtend<Email>();
	});

	it('passes the primitive to the construct function', () => {
		Value.make<Email>((value) => {
			expectTypeOf(value).toEqualTypeOf<string>();
			return ok(value);
		});
	});

	it('requires the construct function to return the primitive', () => {
		// @ts-expect-error a number is not a string
		Value.make<Email>(() => ok(1));
	});

	it('has no equal method', () => {
		expectTypeOf<Email>().not.toHaveProperty('equal');
	});

	it('returns the Result type of the adapter from result', () => {
		expectTypeOf(Email.result('a')).toEqualTypeOf<
			CoreResult<Email, ValueError>
		>();
		expectTypeOf(Email.is('a')).toEqualTypeOf<boolean>();
	});
});

describe('value object', () => {
	it('takes the input fields, which may differ from the output fields', () => {
		expectTypeOf(Password).parameter(0).toEqualTypeOf<{
			readonly value: string;
			readonly encrypted?: boolean;
		}>();
		expectTypeOf(Password({ value: 'x' }).encrypted).toEqualTypeOf<boolean>();
	});

	it('takes the output fields when no input fields are given', () => {
		expectTypeOf(Token).parameter(0).toEqualTypeOf<{
			readonly value: string;
			readonly encrypted: boolean;
		}>();
	});

	it('requires the construct function to return every output field', () => {
		Value.make<Password, { encrypted?: boolean }>(
			// @ts-expect-error encrypted is missing from the output
			({ value }) => ok({ value }),
		);
	});

	it('requires the construct function to return the defined type', () => {
		// @ts-expect-error a plain object is not a Result
		Value.make<Token>((input) => input);
	});

	it('accepts failures of any type', () => {
		Value.make<Token>(() => err(new Error('x')));
		Value.make<Token>(() => err({ code: 42 }));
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
	class Secret extends Value.Class<
		'Secret',
		string,
		{ encrypted: boolean },
		{ encrypted?: boolean }
	>(({ value, encrypted }) => ok({ value, encrypted: encrypted ?? false })) {
		get isEncrypted() {
			return this.encrypted;
		}
	}

	class ApiKey extends Value.Class<'ApiKey', string>((input) => ok(input)) {}

	it('takes the input fields in the constructor', () => {
		expectTypeOf(Secret).constructorParameters.toEqualTypeOf<
			[{ readonly value: string; readonly encrypted?: boolean }]
		>();
	});

	it('exposes output fields and subclass members', () => {
		const instance = new Secret({ value: 'my-secure-password' });

		expectTypeOf(instance.encrypted).toEqualTypeOf<boolean>();
		expectTypeOf(instance.isEncrypted).toEqualTypeOf<boolean>();
	});

	it('accepts only the same class in equal', () => {
		const instance = new Secret({ value: 'my-secure-password' });

		// @ts-expect-error an ApiKey is not a Secret
		instance.equal(new ApiKey({ value: 'x' }));
	});
});

describe('effect adapters', () => {
	it('makes construct functions return effect Result', () => {
		const EffectValue = ValueBase.define(adapters.result);

		const EffectEmail = EffectValue.make<Email>((value) =>
			Result.succeed(value),
		);
		expectTypeOf(EffectEmail.result('a')).toEqualTypeOf<
			Result.Result<Email, ValueError>
		>();
		// @ts-expect-error a core Ok is not an effect Result
		EffectValue.make<Email>((value) => ok(value));
	});

	it('makes construct functions return effect Option', () => {
		const OptionValue = ValueBase.define(adapters.option);

		const OptionEmail = OptionValue.make<Email>((value) => Option.some(value));
		OptionValue.make<Email>(() => Option.none());
		expectTypeOf(OptionEmail.result('a')).toEqualTypeOf<Option.Option<Email>>();
	});
});
