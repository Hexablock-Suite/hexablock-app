import type { GameId } from '../../domain/shared/game-id';
import type { GameProgress } from '../../domain/progress/game-progress';
import type { Score } from '../../domain/shared/score';
import type { ProgressOwner } from '../ports/progress-owner';
import type { ProgressRepository } from '../ports/progress-repository';
import type { PendingScores } from '../ports/saved-game';
import type { ProgressSummary } from './progress-summary';
import { caughtError, FailureCode, Result } from '../result';
import type { UseCase } from '../use-case';

// The request of `LoadProgress`: the game whose saved progress the caller reads (#410).
// The request of `ListLevels` names its game the same way.
export interface LoadProgressRequest {
  readonly gameId: GameId;
}

// Reads the saved progress of one game from the device (APP-FR-04, S3-16 in #151, issue #181).
// It loads the `GameProgress` of the game of the request through the `ProgressRepository` port,
// for the owner of the progress that the port gives (#46),
// and returns its plain read record `ProgressSummary` (#519): the score of the high score, which
// `GameProgress.bestScore()` gives. So the caller holds no object that can change the progress.
// The high score of the record is the higher of two values (SAV-06, #529): the high score of the
// progress, and the pending score of each saved game of the owner and the game, on any board
// figure, which `PendingScores` gives. So a game with only a pending score has a record too.
// A saved game that cannot be read adds no score and never makes the load fail.
// The answer is `undefined` when the game has no saved progress and no pending score. It writes
// nothing, so no pending score ever enters the progress (SAV-07), and it never starts a progress:
// the answer of a game without one is no progress (decision 56).
// The request names the game, as the request of `ListLevels` does (#410). So one `LoadProgress`
// reads every game, and the composition root builds it once.
// No exception leaves `execute()`. A port that throws gives a `load-failed` failure.
export class LoadProgress implements UseCase<LoadProgressRequest, ProgressSummary | undefined> {
  constructor(
    private readonly repository: ProgressRepository,
    private readonly savedGames?: PendingScores,
  ) {}

  async execute(request: LoadProgressRequest): Promise<Result<ProgressSummary | undefined>> {
    try {
      const owner = await this.repository.owner();
      const progress = await this.repository.load(owner, request.gameId);
      return Result.success(summaryOf(progress, await this.pendingOf(owner, request.gameId)));
    } catch (thrown) {
      return Result.failure(caughtError(FailureCode.loadFailed, thrown));
    }
  }

  // The pending scores of the saved games, or none when they cannot be read.
  private async pendingOf(owner: ProgressOwner, gameId: GameId): Promise<readonly Score[]> {
    try {
      return (await this.savedGames?.pendingScoresOf(owner, gameId)) ?? [];
    } catch {
      return [];
    }
  }
}

// The read record of `progress` and the pending scores `pending`, or `undefined` when the game
// has neither. The record has a high score only when the progress keeps one or a score waits.
function summaryOf(
  progress: GameProgress | undefined,
  pending: readonly Score[],
): ProgressSummary | undefined {
  const highScore = pending.reduce(higherOf, progress?.bestScore());
  if (highScore !== undefined) return { highScore };
  return progress === undefined ? undefined : {};
}

// The higher of the two scores. A missing first score gives the second one.
function higherOf(best: Score | undefined, score: Score): Score {
  return best === undefined || score.isHigherThan(best) ? score : best;
}
