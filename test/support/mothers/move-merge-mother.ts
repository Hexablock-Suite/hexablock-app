import { HexAxis, hex } from '../../../src/domain/engine/geometry/hex-topology';
import { Seed } from '../../../src/domain/engine/random/seed';
import { mergeTileSource } from '../../../src/domain/variants/hexa-merge/merge-tile-source';
import { Slide, SlideSense } from '../../../src/domain/variants/hexa-merge/slide';
import { type HexMergeState, mergeState } from '../variants/hexa-merge/merge-game';

// The Hexa Merge boards and slides of the move tests (issue #495).

// One tile as `[q, r, value]`.
export type TileAt = readonly [number, number, number];

const forward = (axis: HexAxis) => Slide.of(axis, SlideSense.forward);
const backward = (axis: HexAxis) => Slide.of(axis, SlideSense.backward);

// A board of `size` with the tiles `[q, r, value]`. With a seed, a new tile follows each slide.
function boardOf(tiles: readonly TileAt[], size: number, seed?: number): HexMergeState {
  return mergeState(
    tiles.map(([q, r, value]) => [hex(q, r), value]),
    size,
    seed === undefined ? undefined : mergeTileSource(Seed.of(seed)),
  );
}

// Two seeds of the tile source, whose first new tile draws a number near 0.1, the chance of a 4
// (MER-07). A search outside the repository tried every seed and kept the nearest draw on each side:
// 4e-10 below 0.1 and 8e-10 over it. No seed draws exactly 0.1.
// Search again after a change of the generator or of the order of the draws.
const SEED_JUST_BELOW_THE_CHANCE_OF_A_4 = 1051536242;
const SEED_JUST_OVER_THE_CHANCE_OF_A_4 = 306924750;

// A hexagon of radius 1. The slide forward on q merges the two tiles of 8 of the line r = 0
// into a tile of 16 on (0, 0), and it empties the cell (-1, 0). The other lines are packed already.
// So the slide leaves one empty cell, and the new tile of 2 or 4 fills the board.
// No two neighbors hold equal tiles after it, so no slide changes the board.
const ONE_CELL_LEFT_AND_NO_MERGE: readonly TileAt[] = [
  [-1, 0, 8],
  [0, 0, 8],
  [1, 0, 32],
  [0, -1, 64],
  [1, -1, 128],
  [-1, 1, 256],
  [0, 1, 512],
];

export const MergeMoveMother = {
  // The three axes of the hexagon, by name.
  axis: { q: HexAxis.q, r: HexAxis.r, s: HexAxis.s },
  forward,
  backward,
  // The six slides of the hexagon: each axis in each sense.
  everySlide: () => HexAxis.all.flatMap((axis) => [forward(axis), backward(axis)]),
  boardOf,
  SEED_JUST_BELOW_THE_CHANCE_OF_A_4,
  SEED_JUST_OVER_THE_CHANCE_OF_A_4,
  oneCellLeftAndNoMerge: (seed: number) => boardOf(ONE_CELL_LEFT_AND_NO_MERGE, 2, seed),
  // Two tiles of 2 on the line of the axis q of a hexagon of radius 2.
  twoTilesOf2: () =>
    mergeState(
      [
        [hex(-2, 0), 2],
        [hex(0, 0), 2],
      ],
      3,
    ),
};
