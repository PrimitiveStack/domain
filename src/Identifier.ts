/**
 * @deprecated Scheduled for removal. `equals` compares only the underlying value
 * without checking identifier type identity. Prefer branded `Value` types instead.
 */
export abstract class Identifier<T> {
	protected constructor(protected readonly value: T) {
		this.value = value;
	}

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
