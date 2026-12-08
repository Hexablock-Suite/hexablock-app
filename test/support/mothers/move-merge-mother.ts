import { HexAxis, hex } from '../../../src/domain/engine/geometry/hex-topology';
import { FixedListPieceSource } from '../../../src/domain/engine/random/piece-source';
import { RandomDraw } from '../../../src/domain/engine/random/random-draw';
import { Mulberry32Random } from '../../../src/domain/engine/random/mulberry32-random';
import { Seed } from '../../../src/domain/engine/random/seed';
import type { Chance } from '../../../src/domain/variants/hexa-merge/chance';
import { MergeTile } from '../../../src/domain/variants/hexa-merge/merge-tile';
import { mergeTileSource } from '../../../src/domain/variants/hexa-merge/merge-tile-source';
import { NewTile } from '../../../src/domain/variants/hexa-merge/new-tile';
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

// A full hexagon of radius 3, the Merge board of the composition root (#810, #554). Only the line
// r = 0 holds two equal neighbors: the tiles of 2 on (-1, 0) and (0, 0). The other lines hold 8, 16
// and 32, picked by (q - r) mod 3, so no two of their neighbors are equal.
// The first slide forward on q merges the two tiles of 2 into a 4 on (0, 0) and empties (-3, 0).
// Its new tile of 2 lies beside the 2 that slid from (-3, 0) to (-2, 0).
// The second slide forward on q merges those two tiles into a 4 on (-2, 0), and its new tile of 2
// fills (-3, 0). Then no two neighbors hold equal tiles, so no slide changes the board.
const ENDS_ON_THE_SECOND_SLIDE: readonly TileAt[] = [
  [0, -3, 8],
  [1, -3, 16],
  [2, -3, 32],
  [3, -3, 8],
  [-1, -2, 16],
  [0, -2, 32],
  [1, -2, 8],
  [2, -2, 16],
  [3, -2, 32],
  [-2, -1, 32],
  [-1, -1, 8],
  [0, -1, 16],
  [1, -1, 32],
  [2, -1, 8],
  [3, -1, 16],
  [-3, 0, 2],
  [-2, 0, 64],
  [-1, 0, 2],
  [0, 0, 2],
  [1, 0, 128],
  [2, 0, 256],
  [3, 0, 512],
  [-3, 1, 32],
  [-2, 1, 8],
  [-1, 1, 16],
  [0, 1, 32],
  [1, 1, 8],
  [2, 1, 16],
  [-3, 2, 16],
  [-2, 2, 32],
  [-1, 2, 8],
  [0, 2, 16],
  [1, 2, 32],
  [-3, 3, 8],
  [-2, 3, 16],
  [-1, 3, 32],
  [0, 3, 8],
];

// A new tile of 2. The board has one empty cell when it appears, so its place picks that cell.
const aNewTwo = () => NewTile.of(RandomDraw.of(0), MergeTile.of(2));

export const MergeMoveMother = {
  forward,
  backward,
  // The six slides of the hexagon: each axis in each sense.
  everySlide: () => HexAxis.all.flatMap((axis) => [forward(axis), backward(axis)]),
  boardOf,
  oneCellLeftAndNoMerge: (seed: number) => boardOf(ONE_CELL_LEFT_AND_NO_MERGE, 2, seed),
  // The board of `ENDS_ON_THE_SECOND_SLIDE`, whose source gives two new tiles of 2.
  endsOnTheSecondSlide: (): HexMergeState =>
    mergeState(
      ENDS_ON_THE_SECOND_SLIDE.map(([q, r, value]) => [hex(q, r), value]),
      4,
      new FixedListPieceSource([aNewTwo(), aNewTwo()]),
    ),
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
