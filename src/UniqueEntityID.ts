import { Identifier } from './Identifier';

/**
 * @deprecated Scheduled for removal alongside `Entity` and `Identifier`.
 * Widens IDs to `string | number`; prefer branded `Value` ID types instead.
 */
export class UniqueEntityID extends Identifier<string | number> {
	constructor(id?: string | number) {
		super(id ?? crypto.randomUUID());
	}
}
