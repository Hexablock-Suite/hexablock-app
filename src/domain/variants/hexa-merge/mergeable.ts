import type { AchievementCount } from '../../achievements/achievement-count';

// The bound of the Merge cell (statement §3.1, classes.md decision 8, APP-NFR-05).
// The rules need three capabilities from a cell: it compares with another cell,
// it merges with a cell that it can merge with, and it gives its own achievement count.
// `T` is the cell type itself, so a merge gives a cell of the same type.
// The state asks `equals()` when it compares two cells, and `canMergeWith()` only when it
// merges them (issue #524). So a cell type where the two answers differ gets the right board.
export interface IMergeable<T> {
  // True when the two cells are equal.
  equals(other: T): boolean;
  // True when the two cells can merge. For `MergeTile` it is true exactly for two equal tiles (§1.4).
  canMergeWith(other: T): boolean;
  // The cell that the two cells make. It throws a RangeError when `canMergeWith()` is false.
  mergeWith(other: T): T;
  // The count that a made cell gives to the achievements, for example the best count of the
  // highest tile (issue #406). `TileMerged` asks it, so the event names no cell class (#524).
  asAchievementCount(): AchievementCount;
}
