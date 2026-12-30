/* oxlint-disable max-classes-per-file -- Test file defines multiple Value.Class/Exception subclasses. */
import { err, ok } from '@primitivestack/core';
import { Option, Result } from 'effect';
import { describe, expect, it } from 'vitest';

import { Exception } from './Exception';
import { adapters, ValueBase, ValueError } from './Value';
import { Value } from './Value.fixtures';

type Email = Value<'Email', string>;
const Email = Value.make<Email>()((value) =>
	value.includes('@') ? ok(value.trim().toLowerCase()) : err('Invalid email'),
);

type Password = Value<'Password', string, { encrypted: boolean }>;
const Password = Value.make<Password>()(
	({ value, encrypted }: { value: string; encrypted?: boolean }) =>
		value.length < 12
			? err('Password must have at least 12 characters')
			: ok({ value, encrypted: encrypted ?? false }),
);

const secret = 'my-secure-password';

describe('primitive value', () => {
	it('returns the normalized value', () => {
		expect(Email(' A@B.com ')).toBe('a@b.com');
	});

	it('compares with ===', () => {
		expect(Email('A@b.com') === Email('a@B.com')).toBe(true);
	});

	it('throws ValueError with the failure as message and cause', () => {
		expect(() => Email('nope')).toThrow(ValueError);
		expect(() => Email('nope')).toThrow('Invalid email');

		try {
			Email('nope');
		} catch (error) {
			if (error instanceof ValueError) {
				expect(error.cause).toBe('Invalid email');
			}
		}
	});

	it('returns the success in the Result type of the adapter', () => {
		expect(Email.result('A@b.com')).toEqual(ok('a@b.com'));
	});

	it('returns the construct function failure unchanged', () => {
		expect(Email.result('nope')).toEqual(err('Invalid email'));
	});

	it('keeps a structured failure unchanged', () => {
		type Radius = Value<'Radius', number>;
		const Radius = Value.make<Radius>()((km) =>
			km >= 1 ? ok(km) : err({ _tag: 'OutOfRange' as const, km }),
		);

		expect(Radius.result(0)).toEqual(err({ _tag: 'OutOfRange', km: 0 }));
		expect(() => Radius(0)).toThrow('Invalid value');
	});

	it('exposes is', () => {
		expect(Email.is('a@b.com')).toBe(true);
		expect(Email.is('nope')).toBe(false);
	});
});

describe('value object', () => {
	it('applies the normalization from the construct function', () => {
		expect(Password({ value: secret }).encrypted).toBe(false);
		expect(Password({ value: secret, encrypted: true }).encrypted).toBe(true);
	});

	it('is frozen', () => {
		expect(Object.isFrozen(Password({ value: secret }))).toBe(true);
	});

	it('does not share the returned object', () => {
		const data = { value: secret, encrypted: false };
		type Same = Value<'Same', string, { encrypted: boolean }>;
		const Same = Value.make<Same>()(() => ok(data));

		expect(Same(data)).not.toBe(data);
		expect(Object.isFrozen(data)).toBe(false);
	});

	it('throws ValueError with the failure message', () => {
		expect(() => Password({ value: 'short' })).toThrow(
			'Password must have at least 12 characters',
		);
	});

	it('exposes result and is', () => {
		const success = Password.result({ value: secret });

		expect(
			success.isOk && success.value.equal(Password({ value: secret })),
		).toBe(true);
		expect(Object.isFrozen(success.isOk && success.value)).toBe(true);
		expect(Password.result({ value: 'short' })).toEqual(
			err('Password must have at least 12 characters'),
		);
		expect(Password.is({ value: secret })).toBe(true);
		expect(Password.is({ value: 'short' })).toBe(false);
	});

	describe('equal', () => {
		type Tagged = Value<
			'Tagged',
			string,
			{ encrypted?: boolean | undefined; tags?: readonly string[] }
		>;
		const Tagged = Value.make<Tagged>()((input) => ok(input));

		it('is true for the same fields, normalized', () => {
			expect(
				Password({ value: secret }).equal(
					Password({ value: secret, encrypted: false }),
				),
			).toBe(true);
		});

		it('ignores key order', () => {
			expect(
				Tagged({ value: 'x', encrypted: true }).equal(
					Tagged({ encrypted: true, value: 'x' }),
				),
			).toBe(true);
		});

		it('is false when a field differs', () => {
			expect(
				Password({ value: secret }).equal(Password({ value: `${secret}!` })),
			).toBe(false);
		});

		it('treats a missing key and an undefined key as different', () => {
			expect(
				Tagged({ value: 'x' }).equal(
					Tagged({ value: 'x', encrypted: undefined }),
				),
			).toBe(false);
		});

		it('treats NaN as equal to NaN', () => {
			type Price = Value<'Price', number, { currency: string }>;
			const Price = Value.make<Price>()((input) => ok(input));

			expect(
				Price({ value: Number.NaN, currency: 'EUR' }).equal(
					Price({ value: Number.NaN, currency: 'EUR' }),
				),
			).toBe(true);
		});

		it('compares arrays in order', () => {
			expect(
				Tagged({ value: 'x', tags: ['a', 'b'] }).equal(
					Tagged({ value: 'x', tags: ['a', 'b'] }),
				),
			).toBe(true);
			expect(
				Tagged({ value: 'x', tags: ['a', 'b'] }).equal(
					Tagged({ value: 'x', tags: ['b', 'a'] }),
				),
			).toBe(false);
		});

		it('compares nested value objects by structure', () => {
			type Account = Value<'Account', string, { password: Password }>;
			const Account = Value.make<Account>()((input) => ok(input));

			expect(
				Account({ value: 'id', password: Password({ value: secret }) }).equal(
					Account({ value: 'id', password: Password({ value: secret }) }),
				),
			).toBe(true);
		});
	});
});

describe('equals', () => {
	it('compares primitive values', () => {
		expect(Value.equals(Email('a@b.com'), Email('A@b.com'))).toBe(true);
		expect(Value.equals(Email('a@b.com'), Email('c@d.com'))).toBe(false);
	});

	it('compares value objects by structure', () => {
		expect(
			Value.equals(Password({ value: secret }), Password({ value: secret })),
		).toBe(true);
	});
});

describe('Class', () => {
	let constructed = 0;

	class Secret extends Value.Class<'Secret', string, { encrypted: boolean }>()(
		({ value, encrypted }: { value: string; encrypted?: boolean }) => {
			constructed += 1;
			return value.length < 12
				? err('Secret must have at least 12 characters')
				: ok({ value, encrypted: encrypted ?? false });
		},
	) {
		get isEncrypted() {
			return this.encrypted;
		}
	}

	it('applies the normalization and runs subclass members', () => {
		const instance = new Secret({ value: secret });

		expect(instance).toBeInstanceOf(Secret);
		expect(instance.value).toBe(secret);
		expect(instance.encrypted).toBe(false);
		expect(instance.isEncrypted).toBe(false);
	});

	it('is frozen', () => {
		expect(Object.isFrozen(new Secret({ value: secret }))).toBe(true);
	});

	it('throws ValueError with the failure message', () => {
		expect(() => new Secret({ value: 'short' })).toThrow(ValueError);
		expect(() => new Secret({ value: 'short' })).toThrow(
			'Secret must have at least 12 characters',
		);
	});

	it('returns a subclass instance from result, running construct once', () => {
		constructed = 0;
		const success = Secret.result({ value: secret });

		expect(constructed).toBe(1);
		expect(success.isOk && success.value).toBeInstanceOf(Secret);
		expect(success.isOk && success.value.isEncrypted).toBe(false);
		expect(Object.isFrozen(success.isOk && success.value)).toBe(true);
	});

	it('returns the construct function failure from result', () => {
		expect(Secret.result({ value: 'short' })).toEqual(
			err('Secret must have at least 12 characters'),
		);
	});

	it('exposes is', () => {
		expect(Secret.is({ value: secret })).toBe(true);
		expect(Secret.is({ value: 'short' })).toBe(false);
	});

	it('compares instances by structure', () => {
		expect(
			new Secret({ value: secret }).equal(
				new Secret({ value: secret, encrypted: false }),
			),
		).toBe(true);
		expect(
			new Secret({ value: secret }).equal(new Secret({ value: `${secret}!` })),
		).toBe(false);
	});
});

describe('effect adapters', () => {
	it('reads and builds effect Result', () => {
		const EffectValue = ValueBase.define(adapters.result);
		type Code = Value<'Code', string>;
		const Code = EffectValue.make<Code>()((value) =>
			value.length === 3
				? Result.succeed(value.toUpperCase())
				: Result.fail('Bad code'),
		);

		expect(Code('abc')).toBe('ABC');
		expect(() => Code('ab')).toThrow('Bad code');
		expect(Code.result('abc')).toEqual(Result.succeed('ABC'));
		expect(Code.result('ab')).toEqual(Result.fail('Bad code'));
	});

	it('reads and builds effect Option, failing with a generic message', () => {
		const OptionValue = ValueBase.define(adapters.option);
		type Code = Value<'Code', string>;
		const Code = OptionValue.make<Code>()((value) =>
			value.length === 3 ? Option.some(value) : Option.none(),
		);

		expect(Code('abc')).toBe('abc');
		expect(() => Code('ab')).toThrow('Invalid value');
		expect(Code.result('abc')).toEqual(Option.some('abc'));
		expect(Option.isNone(Code.result('ab'))).toBe(true);
	});
});

describe('ValueError', () => {
	it('uses the message of an Error failure', () => {
		const cause = new Error('boom');
		const error = new ValueError(cause);

		expect(error.message).toBe('boom');
		expect(error.cause).toBe(cause);
	});

	it('uses the message of an Exception failure, and keeps it as cause', () => {
		class Missing extends Exception('Missing')<{ message: string }> {}
		const failure = new Missing({ message: 'No such file' });
		type File = Value<'File', string>;
		const File = Value.make<File>()(() => err(failure));

		expect(() => File('a.txt')).toThrow(ValueError);
		expect(() => File('a.txt')).toThrow('No such file');

		try {
			File('a.txt');
		} catch (error) {
			if (error instanceof ValueError) {
				expect(error.cause).toBe(failure);
			}
		}
	});
});
