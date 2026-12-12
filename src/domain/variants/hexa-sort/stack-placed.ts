import { GameEvent } from '../../engine/events/game-events';
import type { GameId } from '../../shared/game-id';
import type { MatchId } from '../../engine/match-id';
import type { ColorStack } from './color-stack';

// The event of one accepted Hexa Sort placement (issue #293): the cell that takes the stack of the
// tray, and the stack itself as the player placed it (#857). The photo of the state after the turn
// builds it first, before the `RunTransferred` and `StackCleared` events of the cascade, and
// `GameEngine` records it with the ids of the game (classes.md decision 29). The screen snaps the
// placed stack into its cell and shows it until its first run leaves, so no code compares two boards.
// It does not count for the achievements.
// Every field is private (rule R-domain-private-fields). A listener receives the data
// through `deliverTo()`.
export class StackPlaced<TCoord> extends GameEvent {
  constructor(
    gameId: GameId,
    private readonly matchId: MatchId,
    private readonly at: TCoord,
    private readonly stack: ColorStack,
  ) {
    super(gameId);
  }

  // Gives the data of the event to `receiver`. It returns nothing.
  // Only a listener of the edge calls it (rule R-no-delivery-call).
  deliverTo(receiver: StackPlacedReceiver<TCoord>): void {
    this.withGameId((gameId) => receiver.receive(gameId, this.matchId, this.at, this.stack));
  }
}

// The receiver of the data of a `StackPlaced` event. A listener of the edge implements it,
// for example the state mapper of Hexa Sort for the animation of the move (#293). No code of
// `src/domain/` or `src/application/` calls `deliverTo()` (rule R-no-delivery-call).
export interface StackPlacedReceiver<TCoord> {
  receive(gameId: GameId, matchId: MatchId, at: TCoord, stack: ColorStack): void;
}
