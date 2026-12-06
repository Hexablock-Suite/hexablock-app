import { GameEvent } from '../../engine/events/game-events';
import type { GameId } from '../../shared/game-id';
import type { MatchId } from '../../engine/match-id';

// One tile of a Hexa Merge slide that changes its cell: it leaves `from` and ends on `to`.
// When two tiles merge, each one that moves has its own move to the cell of the made tile.
export type TileMove<TCoord> = readonly [from: TCoord, to: TCoord];

// The event of one accepted Hexa Merge slide (issue #293): the move of each tile that changes its
// cell, line by line from the leading edge, and the cell of each tile that a merge made, in the
// order of the merges. The photo of the state after the slide builds it first, before the
// `TileMerged` events of the same slide and the `TileAdded` event of the new tile, and
// `GameEngine` records it with the ids of the game (classes.md decision 29). The screen slides
// the tiles and bumps the merged ones, so no code compares two boards.
// The event keeps frozen copies of both lists, so a later change of the caller lists never
// reaches it. It does not count for the achievements.
// Every field is private (rule R-domain-private-fields). A listener receives the data
// through `deliverTo()`.
export class TilesSlid<TCoord> extends GameEvent {
  private readonly moves: readonly TileMove<TCoord>[];
  private readonly mergedAt: readonly TCoord[];

  constructor(
    gameId: GameId,
    private readonly matchId: MatchId,
    moves: readonly TileMove<TCoord>[],
    mergedAt: readonly TCoord[],
  ) {
    super(gameId);
    this.moves = Object.freeze(moves.map((move) => Object.freeze([...move] as const)));
    this.mergedAt = Object.freeze([...mergedAt]);
  }

  // Gives the data of the event to `receiver`. It returns nothing.
  // Only a listener of the edge calls it (rule R-no-delivery-call).
  deliverTo(receiver: TilesSlidReceiver<TCoord>): void {
    this.withGameId((gameId) => receiver.receive(gameId, this.matchId, this.moves, this.mergedAt));
  }
}

// The receiver of the data of a `TilesSlid` event. A listener of the edge implements it,
// for example the state mapper of Hexa Merge for the animation of the move (#293). No code of
// `src/domain/` or `src/application/` calls `deliverTo()` (rule R-no-delivery-call).
export interface TilesSlidReceiver<TCoord> {
  receive(
    gameId: GameId,
    matchId: MatchId,
    moves: readonly TileMove<TCoord>[],
    mergedAt: readonly TCoord[],
  ): void;
}
