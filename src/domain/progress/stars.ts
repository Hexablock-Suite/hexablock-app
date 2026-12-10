import type { ValueReceiver } from '../shared/value-receiver';

// The stars of one won level, or the sum of the stars of many levels (classes.md decision 42,
// issues #204 and #712). A sum of stars is one more star count. `ListLevels` adds the kept stars
// of the levels of one figure (STA-07). `CountStars` adds those sums for the games of the map (STA-08).
// It is an immutable class that checks its own value: it never changes, and two star counts are equal when their values are equal.
// A star count is a safe integer of 0 or more. It is the rule of the backend `Stars`
// (hexablock-api#88), so the app never keeps a star count that the backend refuses.
// Any other number throws a RangeError. A negative zero is stored as 0.
// The object is frozen, so no caller writes the value.
// The value is private (issue #228). `deliverTo()` gives the number to a receiver,
// and no operation returns it. Only an adapter of the edge calls `deliverTo()`:
// the domain and the use cases call `equals()`, `isMoreThan()` and `plus()`.
export class Stars {
  private constructor(private readonly value: number) {
    Object.freeze(this);
  }

  static of(value: number): Stars {
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new RangeError(`A star count needs a whole number of 0 or more, not ${value}.`);
    }
    return new Stars(value === 0 ? 0 : value);
  }

  // Two star counts are equal when they hold the same value.
  equals(other: Stars): boolean {
    return this.value === other.value;
  }

  // Gives the number of this star count to `receiver`. It returns nothing.
  deliverTo(receiver: ValueReceiver<number>): void {
    receiver.receive(this.value);
  }

  // The star count that holds this count and `other` together. `ListLevels` adds the stars of
  // the levels of one figure with it (#679), and `CountStars` adds the sums of the games (#712).
  plus(other: Stars): Stars {
    return Stars.of(this.value + other.value);
  }

  // Tells if this count is above `other`. An equal count is not more.
  // More stars is the better level result (DS-4).
  isMoreThan(other: Stars): boolean {
    return this.value > other.value;
  }
}
