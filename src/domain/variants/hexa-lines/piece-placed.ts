import { GameEvent } from '../../engine/events/game-events';
import type { GameId } from '../../shared/game-id';
import type { MatchId } from '../../engine/match-id';

// The event of one accepted Hexa Lines placement (issue #293): the spaces that the placed piece
// covers, in the order of the cells of the piece. The photo of the state after the placement
// builds it, before the `LinesCleared` event of the same placement, and `GameEngine` records it
// with the ids of the game (classes.md decision 29). The screen animates the piece into these
// spaces, so no code compares two boards.
// The event keeps a frozen copy of the spaces, so a later change of the caller list never
// reaches it. It does not count for the achievements.
// Every field is private (rule R-domain-private-fields). A listener receives the data
// through `deliverTo()`.
export class PiecePlaced<TCoord> extends GameEvent {
  private readonly spaces: readonly TCoord[];

  constructor(
    gameId: GameId,
    private readonly matchId: MatchId,
    spaces: readonly TCoord[],
  ) {
    super(gameId);
    this.spaces = Object.freeze([...spaces]);
  }

  // Gives the data of the event to `receiver`. It returns nothing.
  // Only a listener of the edge calls it (rule R-no-delivery-call).
  deliverTo(receiver: PiecePlacedReceiver<TCoord>): void {
    this.withGameId((gameId) => receiver.receive(gameId, this.matchId, this.spaces));
  }
}

// The receiver of the data of a `PiecePlaced` event. A listener of the edge implements it,
// for example the state mapper of Hexa Lines for the animation of the move (#293). No code of
// `src/domain/` or `src/application/` calls `deliverTo()` (rule R-no-delivery-call).
export interface PiecePlacedReceiver<TCoord> {
  receive(gameId: GameId, matchId: MatchId, spaces: readonly TCoord[]): void;
}
