// oxlint-disable-next-line typescript/no-deprecated -- Deprecated UniqueEntityID class retained until scheduled removal.
import { Identifier } from './Identifier';

/**
 * @deprecated Scheduled for removal alongside `Entity` and `Identifier`.
 * Widens IDs to `string | number`; prefer branded `Value` ID types instead.
 */
// oxlint-disable-next-line typescript/no-deprecated -- Deprecated UniqueEntityID class retained until scheduled removal.
export class UniqueEntityID extends Identifier<string | number> {
	constructor(id?: string | number) {
		// oxlint-disable-next-line typescript/no-deprecated, typescript/no-unsafe-argument, typescript/no-unsafe-call, typescript/no-unsafe-member-access -- Deprecated Identifier super call; global Web Crypto API is available at runtime.
		super(id ?? crypto.randomUUID());
	}
}
