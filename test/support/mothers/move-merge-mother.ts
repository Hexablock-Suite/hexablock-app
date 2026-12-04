import { HexAxis, hex } from '../../../src/domain/engine/geometry/hex-topology';
import { Mulberry32Random } from '../../../src/domain/engine/random/mulberry32-random';
import { Seed } from '../../../src/domain/engine/random/seed';
import type { Chance } from '../../../src/domain/variants/hexa-merge/chance';
import { mergeTileSource } from '../../../src/domain/variants/hexa-merge/merge-tile-source';
import { Slide, SlideSense } from '../../../src/domain/variants/hexa-merge/slide';
import { delivered } from '../engine/value-receiver';
import { type HexMergeState, mergeState } from '../variants/hexa-merge/merge-game';

// The Hexa Merge boards and slides of the move tests (issue #495).

// One tile as `[q, r, value]`.
export type TileAt = readonly [number, number, number];

const forward = (axis: HexAxis) => Slide.of(axis, SlideSense.forward);
const backward = (axis: HexAxis) => Slide.of(axis, SlideSense.backward);

// A board of `size` with the tiles `[q, r, value]`.
function boardOf(
  tiles: readonly TileAt[],
  size: number,
  seed?: number,
  fourChance?: Chance,
): HexMergeState {
  const source = seed === undefined ? undefined : mergeTileSource(Seed.of(seed), fourChance);
  return mergeState(
    tiles.map(([q, r, value]) => [hex(q, r), value]),
    size,
    source,
  );
}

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
  forward,
  backward,
  // The six slides of the hexagon: each axis in each sense.
  everySlide: () => HexAxis.all.flatMap((axis) => [forward(axis), backward(axis)]),
  boardOf,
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
  // The draw of a seeded tile source that picks 2 or 4 for its first new tile. The source reads
  // the draw of the cell first and this draw second (`mergeTileSource()`), from the generator
  // of its seed.
  chanceDrawOf: (seed: number): number => {
    const random = Mulberry32Random.from(Seed.of(seed));
    random.next();
    return delivered(random.next());
  },
};
