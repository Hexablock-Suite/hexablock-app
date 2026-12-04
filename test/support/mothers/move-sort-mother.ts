import type { ColorStack } from '../../../src/domain/variants/hexa-sort/color-stack';
import { square } from '../engine/square-topology';
import { row, sortState, stack, tiles } from '../variants/hexa-sort/sort-game';

// The Hexa Sort rows of the move tests (issue #495).

// A chosen row of `length` square cells. `content` gives the stack of each filled column,
// the tray offers `offered` from a fixed list, and the level needs `goalsNeeded` cleared stacks.
export interface SortRow {
  readonly length: number;
  readonly content: readonly [number, ColorStack][];
  readonly offered: readonly ColorStack[];
  readonly goalsNeeded?: number;
}

export const SortMoveMother = {
  // A row of 3 cells where one placement clears two stacks. The placed stack gives its 4 red
  // tiles to the 6 red tiles of (0, 0), so that stack clears with 10 tiles. Then its blue tile
  // goes to the 9 blue tiles of (2, 0), so that stack clears with 11 tiles, its green tile
  // included.
  twoClearsInOneTurn: (): SortRow => ({
    length: 3,
    content: [
      [0, stack(...tiles('red', 6))],
      [2, stack('green', ...tiles('blue', 9))],
    ],
    offered: [stack('blue', ...tiles('red', 4)), stack('yellow')],
  }),
  // The turn clears one stack of 11 tiles on (0, 0), and the game goes on.
  oneClearState: () =>
    sortState({
      board: row(2, [[square(0, 0), stack('green', ...tiles('red', 6))]]),
      offered: [stack(...tiles('red', 4)), stack('blue')],
    }),
  // The turn clears the one goal stack, so it ends the game.
  lastGoalState: () =>
    sortState({
      board: row(3, [[square(0, 0), stack(...tiles('red', 6))]]),
      offered: [stack(...tiles('red', 4)), stack('blue')],
      goalsNeeded: 1,
    }),
};
