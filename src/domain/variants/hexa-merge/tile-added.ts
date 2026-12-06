import { GameEvent } from '../../engine/events/game-events';
import type { GameId } from '../../shared/game-id';
import type { MatchId } from '../../engine/match-id';

// The event of the new tile after one accepted Hexa Merge slide (issue #293): the cell that the
// draw picked and the tile on it. A slide that leaves no empty cell, or a source that has ended,
// adds no tile and gives no event. The photo of the state after the slide builds it last, after
// the `TilesSlid` and `TileMerged` events of the same slide, and `GameEngine` records it with the
// ids of the game (classes.md decision 29). The screen pops the new tile in, so no code compares
// two boards. A tile is a value, so the event shares it. It does not count for the achievements.
// Every field is private (rule R-domain-private-fields). A listener receives the data
// through `deliverTo()`.
export class TileAdded<TCell, TCoord> extends GameEvent {
  constructor(
    gameId: GameId,
    private readonly matchId: MatchId,
    private readonly at: TCoord,
    private readonly tile: TCell,
  ) {
    super(gameId);
  }

  // Gives the data of the event to `receiver`. It returns nothing.
  // Only a listener of the edge calls it (rule R-no-delivery-call).
  deliverTo(receiver: TileAddedReceiver<TCell, TCoord>): void {
    this.withGameId((gameId) => receiver.receive(gameId, this.matchId, this.at, this.tile));
  }
}

// The receiver of the data of a `TileAdded` event. A listener of the edge implements it,
// for example the state mapper of Hexa Merge for the animation of the move (#293). No code of
// `src/domain/` or `src/application/` calls `deliverTo()` (rule R-no-delivery-call).
export interface TileAddedReceiver<TCell, TCoord> {
  receive(gameId: GameId, matchId: MatchId, at: TCoord, tile: TCell): void;
}
