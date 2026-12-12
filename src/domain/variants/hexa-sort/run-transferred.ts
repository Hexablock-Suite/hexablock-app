import { GameEvent } from '../../engine/events/game-events';
import type { GameId } from '../../shared/game-id';
import type { MatchId } from '../../engine/match-id';
import type { ColorStack } from './color-stack';

// The event of one transfer of a Hexa Sort cascade (issue #293): the top run of the stack at
// `from` moves onto the stack at `to`. The event carries the run itself, a stack of the tiles that
// moved, all of one color (#857). The state after the turn cannot give that run when the cascade
// goes on. A cascade of three transfers gives three events, in the order of the transfers, and a `StackCleared` event comes right after
// the transfer that filled its stack. The photo of the state after the turn builds them, and
// `GameEngine` records them with the ids of the game (classes.md decision 29). The screen moves
// the run from one stack to the other and bumps the stack that receives it, in that order, so no
// code compares two boards.
// It does not count for the achievements.
// Every field is private (rule R-domain-private-fields). A listener receives the data
// through `deliverTo()`.
export class RunTransferred<TCoord> extends GameEvent {
  constructor(
    gameId: GameId,
    private readonly matchId: MatchId,
    private readonly from: TCoord,
    private readonly to: TCoord,
    private readonly run: ColorStack,
  ) {
    super(gameId);
  }

  // Gives the data of the event to `receiver`. It returns nothing.
  // Only a listener of the edge calls it (rule R-no-delivery-call).
  deliverTo(receiver: RunTransferredReceiver<TCoord>): void {
    this.withGameId((gameId) =>
      receiver.receive(gameId, this.matchId, this.from, this.to, this.run),
    );
  }
}

// The receiver of the data of a `RunTransferred` event. A listener of the edge implements it,
// for example the state mapper of Hexa Sort for the animation of the move (#293). No code of
// `src/domain/` or `src/application/` calls `deliverTo()` (rule R-no-delivery-call).
export interface RunTransferredReceiver<TCoord> {
  receive(gameId: GameId, matchId: MatchId, from: TCoord, to: TCoord, run: ColorStack): void;
}
