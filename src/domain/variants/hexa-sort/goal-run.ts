import { TileCount } from './tile-count';

// The goal run of Hexa Sort: the count of tiles of one color on top of a stack that clears
// the stack (statement §1.3, SOR-12, D21, issue #524).
// It is an immutable class that checks its own value: it never changes, and two goal runs are equal when their values are equal.
// It is a threshold, not a height. So it gives no points, and no stack keeps it as its height.
// A goal run of 0 clears a stack with no tiles, so `of()` rejects it.
// Any number that is not a safe integer of 1 or more throws a RangeError.
// The object is frozen, so no caller writes the value. No operation returns the value.
export class GoalRun {
  private constructor(private readonly value: number) {
    Object.freeze(this);
  }

  static of(value: number): GoalRun {
    if (!Number.isSafeInteger(value) || value < 1) {
      throw new RangeError(`A goal run needs a whole number of 1 or more, not ${value}.`);
    }
    return new GoalRun(value);
  }

  // Two goal runs are equal when they hold the same value.
  equals(other: GoalRun): boolean {
    return this.value === other.value;
  }

  // Tells if a top run of `run` tiles reaches the goal. A longer top run reaches it too.
  // The goal is itself a count of tiles, so `TileCount` compares the two counts.
  isReachedBy(run: TileCount): boolean {
    return run.isAtLeast(TileCount.of(this.value));
  }
}
