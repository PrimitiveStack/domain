// oxlint-disable-next-line typescript/no-deprecated -- Deprecated Entity class retained until scheduled removal.
import { UniqueEntityID } from './UniqueEntityID';

/**
 * @deprecated Scheduled for removal. `equals` compares only `id` without
 * checking entity type identity, so different subclasses with the same ID compare equal.
 */
export abstract class Entity {
	// oxlint-disable-next-line typescript/no-deprecated -- Deprecated Entity class retained until scheduled removal.
	readonly id: UniqueEntityID;
	// oxlint-disable-next-line typescript/no-deprecated -- Deprecated Entity class retained until scheduled removal.
	protected constructor(id: UniqueEntityID | undefined) {
		// oxlint-disable-next-line typescript/no-deprecated -- Deprecated Entity class retained until scheduled removal.
		this.id = id ?? new UniqueEntityID();
	}

	// oxlint-disable-next-line typescript/no-deprecated -- Deprecated Entity class retained until scheduled removal.
	public equals(entity: Entity) {
		if (this === entity) {
			return true;
		}

		return this.id.equals(entity.id);
	}
}
