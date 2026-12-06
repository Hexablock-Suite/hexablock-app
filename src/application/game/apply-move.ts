import type { BoardState, SnapshotOf } from '../../domain/engine/board/board-state';
import type { Cloneable } from '../../domain/engine/cloneable';
import type { GameEvent } from '../../domain/engine/events/game-events';
import type { ContinueOffer } from '../ports/continue-offer';
import type { GameEventPublisher } from '../ports/game-event-publisher';
import { moveResultOf, type MoveResult, type ViewOf } from './move-result';
import type { SavedGameKeeper } from './saved-game-keeper';
import { caughtError, FailureCode, Result, UseCaseError } from '../result';
import type { GameRepository } from '../ports/game-repository';
import type { UseCase } from '../use-case';

// The request of `ApplyMove`: the move only (docs/architecture/flows.md).
export interface ApplyMoveRequest<TMove> {
  readonly move: TMove;
}

// The offer of a game that never offers to continue.
const NEVER_DUE: ContinueOffer<unknown> = { isDueIn: () => false };

// Plays one move on the running game (APP-FR-03, view 3.2).
// The engine plays the turn, so the turn cycle stays in the domain (D1).
// No exception leaves `execute()`. The failures:
// - `no-running-game`: the repository has no engine.
// - `move-rejected`: the rules reject the move. The engine keeps its state.
// - `move-failed`: the engine throws before it saves the turn, for example after the game ends.
// The engine records its events and tells nobody (decision 52). After the turn, `ApplyMove`
// takes the events of the engine and gives each one to `events`, the publisher port (#233).
// The turn is saved before the delivery. So a publisher failure gives a success built from
// the saved state (decision 29). The success carries each failed delivery as a `publish-failed`
// `UseCaseError` in `failedDeliveries` (issues 132 and #342).
// The publisher failure is no domain concept (decision 48), so it stays in this use case.
// `ApplyMove` logs nothing: the logging aspect logs each call and its failed deliveries.
// A game with a saved game has `savedGame`: after an accepted move, `ApplyMove` keeps the saved
// game before it answers (#529, #531). A game with no levels keeps its pending score (SAV-05).
// A game with levels writes the record of the level in play, and a move that loses the level
// removes it, because it leaves nothing to save (SAV-14). A failed write does not fail the move:
// the success carries it as `saveFailure`, and the logging aspect copies it into the log entry.
// The success also carries the events of the turn, in order, so a presenter can show a message
// of the move (#189). A rejected move gives a failure, which carries no event.
// It carries the points of the turn too, which the engine gives with the result of the turn, so
// the screen shows the points of the move with no subtraction of two scores (#294).
// It asks `offer` for the photo before and after the turn (MER-13, #578). When the answer turns
// from false to true, the success offers to continue. A game with no offer never does.
// An undo takes the state back, so the same move offers again with no stored value.
export class ApplyMove<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
> implements UseCase<ApplyMoveRequest<TMove>, MoveResult<TCell, TCoord, ViewOf<TState>>> {
  constructor(
    private readonly games: GameRepository<TCell, TCoord, TMove, TState>,
    private readonly events: GameEventPublisher,
    private readonly offer: ContinueOffer<SnapshotOf<TState>> = NEVER_DUE,
    private readonly savedGame?: SavedGameKeeper,
  ) {}

  async execute(
    request: ApplyMoveRequest<TMove>,
  ): Promise<Result<MoveResult<TCell, TCoord, ViewOf<TState>>>> {
    try {
      const engine = this.games.current();
      if (engine === undefined) {
        return Result.failure(new UseCaseError(FailureCode.noRunningGame, 'No game is running.'));
      }
      const wasDue = this.offer.isDueIn(engine.snapshot());
      const turn = engine.tryPlay(request.move);
      const events = Object.freeze([...engine.takeEvents()]);
      const failedDeliveries = this.deliver(events);
      if (!turn.wasAccepted()) {
        return Result.failure(
          new UseCaseError(FailureCode.moveRejected, 'The rules rejected the move.'),
        );
      }
      const offers = !wasDue && this.offer.isDueIn(engine.snapshot());
      const result: MoveResult<TCell, TCoord, ViewOf<TState>> = {
        ...moveResultOf(engine, turn.leadsTo()),
        events,
        points: turn.pointsOfTurn(),
        ...(offers ? { offersToContinue: true } : {}),
        ...(failedDeliveries.length === 0
          ? {}
          : { failedDeliveries: Object.freeze(failedDeliveries) }),
      };
      if (this.savedGame === undefined) return Result.success(result);
      return Result.success({ ...result, ...(await this.savedGame.after(result)) });
    } catch (thrown) {
      return Result.failure(caughtError(FailureCode.moveFailed, thrown));
    }
  }

  // Gives each event of the turn to the publisher. The turn is already saved, so a publisher
  // that throws must not change the answer: this method keeps the error and goes on.
  // It returns one `publish-failed` error for each event that the publisher refused.
  private deliver(events: readonly GameEvent[]): UseCaseError[] {
    const failed: UseCaseError[] = [];
    for (const event of events) {
      try {
        this.events.publish(event);
      } catch (error) {
        failed.push(caughtError(FailureCode.publishFailed, error));
      }
    }
    return failed;
  }
}
