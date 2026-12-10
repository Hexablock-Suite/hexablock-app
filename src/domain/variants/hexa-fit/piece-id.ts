import type { ValueReceiver } from '../../shared/value-receiver';

// The cell content of Hexa Fit: the id of the piece that covers the cell (REQUIREMENTS.md §1).
// It is an immutable class: it never changes. Two ids are equal when their values are equal.
// The value stays a string, because a level file names each piece with a text id.
// An empty id, or an id of only spaces, throws a RangeError.
// The value is private (classes.md decision 49). `deliverTo()` gives the text to a receiver,
// and no operation returns it (issue #237). An error that names a piece carries the id
// as its `cause`. A collection finds an id with `equals()`.
export class PieceId {
  private constructor(private readonly value: string) {}

  static of(value: string): PieceId {
    if (value.trim() === '') throw new RangeError('A piece id cannot be empty.');
    return new PieceId(value);
  }

  equals(other: PieceId): boolean {
    return this.value === other.value;
  }

  // Gives the text of the id to `receiver`. It returns nothing.
  deliverTo(receiver: ValueReceiver<string>): void {
    receiver.receive(this.value);
  }
}
