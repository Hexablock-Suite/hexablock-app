import { AchievementCounters } from '../../domain/achievements/achievement-counters';
import type { CountsForAchievements } from '../../domain/achievements/counts-for-achievements';
import type { GameId } from '../../domain/shared/game-id';
import type { AchievementCounterRepository } from '../ports/achievement-counter-repository';
import type { ProgressRepository } from '../ports/progress-repository';
import { caughtError, FailureCode, Result } from '../result';
import type { UseCase } from '../use-case';

// The request of `CountMoveEvent`: one event of a move that counts for the achievements, and the
// id of its game. The event keeps its game id private, so the listener of layer 3 receives the id
// through `deliverTo()` and gives it here (rule R-no-delivery-call).
export interface CountMoveEventRequest {
  readonly gameId: GameId;
  readonly event: CountsForAchievements;
}

// Counts one event of a move for the achievements (issue #557, classes.md decisions 57 and 60).
// It reads the owner of the progress once, as `ListAchievements` does, so the counters belong to the
// owner of the device and two players on one device never share them (ACH-11, issue #467).
// It loads the counters of the game of the event for that owner through the
// `AchievementCounterRepository` port, or starts new counters when the game has none. The event records its own count in them, and the
// use case saves them. The counters are their own boundary, so the use case changes one boundary
// and never the game (decision 52).
// An undo takes no count back, because an event is a fact that happened (decision 26).
// The response is empty: `ListAchievements` reads the saved counters.
// No exception leaves `execute()`. A port that throws gives a `save-failed` failure (issue #384).
// A load that cannot read the saved counters writes nothing, so the saved text stays.
// The composition root wraps it in `LoggingAspect`, so each failure reaches the log once.
export class CountMoveEvent implements UseCase<CountMoveEventRequest, void> {
  constructor(
    private readonly counters: AchievementCounterRepository,
    private readonly progress: Pick<ProgressRepository, 'owner'>,
  ) {}

  async execute({ gameId, event }: CountMoveEventRequest): Promise<Result<void>> {
    try {
      const owner = await this.progress.owner();
      const counters =
        (await this.counters.load(owner, gameId)) ?? AchievementCounters.start(gameId);
      event.recordIn(counters);
      await this.counters.save(owner, counters);
      return Result.success(undefined);
    } catch (thrown) {
      return Result.failure(caughtError(FailureCode.saveFailed, thrown));
    }
  }
}
