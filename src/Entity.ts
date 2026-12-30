/* oxlint-disable typescript/no-deprecated -- Deprecated Entity class retained until scheduled removal. */
import { UniqueEntityID } from './UniqueEntityID';

/**
 * @deprecated Scheduled for removal. `equals` compares only `id` without
 * checking entity type identity, so different subclasses with the same ID compare equal.
 */
export abstract class Entity {
	readonly id: UniqueEntityID;
	protected constructor(id: UniqueEntityID | undefined) {
		this.id = id ?? new UniqueEntityID();
	}

	public equals(entity: Entity) {
		if (this === entity) {
			return true;
		}

		return this.id.equals(entity.id);
	}
}
