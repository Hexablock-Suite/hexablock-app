import type { MoveResult } from '../../../../src/application/game/move-result';
import { HexGeometry } from '../../../../src/domain/engine/geometry/hex-geometry';
import { hex, type HexCoord } from '../../../../src/domain/engine/geometry/hex-topology';
import type { MergeTile } from '../../../../src/domain/variants/hexa-merge/merge-tile';
import { delivered } from '../../engine/value-receiver';
import type { TileAt } from '../../mothers/move-merge-mother';
import { valueOf as tileValueOf } from '../../variants/hexa-merge/merge-game';

// Reads the tiles of a Merge answer for the Merge Testing APIs (issue #495).

const hexTopology = new HexGeometry().createTopology();

// The tiles of a move result as `q,r:value`, sorted, so a test compares boards by value.
export function tilesOf(result: MoveResult<unknown, unknown>): string[] {
  const cells = result.cells as [HexCoord, MergeTile][];
  return cells.map(([c, tile]) => `${delivered(hexTopology.key(c))}:${tileValueOf(tile)}`).sort();
}

// The tiles `[q, r, value]` as `q,r:value`, sorted.
export function shownTiles(tiles: readonly TileAt[]): string[] {
  return tiles.map(([q, r, value]) => `${delivered(hexTopology.key(hex(q, r)))}:${value}`).sort();
}

// The values of the tiles of an answer, in the order of its cells.
export function tileValuesOf(result: MoveResult<unknown, unknown>): number[] {
  return result.cells.map(([, tile]) => tileValueOf(tile as MergeTile));
}
