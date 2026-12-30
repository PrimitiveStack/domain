/**
 * @deprecated Scheduled for removal. `equals` compares only the underlying value
 * without checking identifier type identity. Prefer branded `Value` types instead.
 */
export abstract class Identifier<T> {
	protected readonly value: T;

	protected constructor(value: T) {
		this.value = value;
	}

	// oxlint-disable-next-line typescript/no-deprecated -- Deprecated Identifier class retained until scheduled removal.
	equals(id: Identifier<T>): boolean {
		return id.toValue() === this.value;
	}

	toString() {
		return String(this.value);
	}

	toValue(): T {
		return this.value;
	}
}
