import type { GameEvent } from '../../engine/events/game-events';
import type { MatchId } from '../../engine/match-id';
import type { GameId } from '../../shared/game-id';
import { TileAdded } from './tile-added';
import { TilesSlid, type TileMove } from './tiles-slid';

// The facts of the last Hexa Merge slide for its events (#293): the move of each tile that changed
// its cell, the cell of each tile that a merge made, in the order of the merges, and the new tile
// of the slide with its cell, once the rules add it. `MergeState` keeps one record of its last
// slide. A record never changes: `withAddedTile()` gives a new record. It keeps frozen copies of
// its lists. Every field is private (rule R-domain-private-fields).
export class SlideRecord<TCell, TCoord> {
  private readonly moves: readonly TileMove<TCoord>[];
  private readonly mergedAt: readonly TCoord[];

  constructor(
    moves: readonly TileMove<TCoord>[],
    mergedAt: readonly TCoord[],
    private readonly added?: readonly [at: TCoord, tile: TCell],
  ) {
    this.moves = Object.freeze([...moves]);
    this.mergedAt = Object.freeze([...mergedAt]);
    Object.freeze(this);
  }

  // The same slide with its new tile `tile` on the cell `at`.
  withAddedTile(at: TCoord, tile: TCell): SlideRecord<TCell, TCoord> {
    return new SlideRecord(this.moves, this.mergedAt, [at, tile]);
  }

  // The `TilesSlid` event of the slide in the game `game` and the match `match`.
  slideEvent(game: GameId, match: MatchId): GameEvent {
    return new TilesSlid(game, match, this.moves, this.mergedAt);
  }

  // The `TileAdded` event of the new tile, or none when the slide added no tile.
  addedTileEvents(game: GameId, match: MatchId): readonly GameEvent[] {
    if (this.added === undefined) return [];
    const [at, tile] = this.added;
    return [new TileAdded(game, match, at, tile)];
  }
}
