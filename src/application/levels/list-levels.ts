import { AchievementCount } from '../../domain/achievements/achievement-count';
import type { GameId } from '../../domain/shared/game-id';
import type { GameProgress } from '../../domain/progress/game-progress';
import type { TopologyId } from '../../domain/shared/topology-id';
import type { LevelDefinition } from '../../domain/progress/level-definition';
import { LevelStatus } from '../../domain/progress/level-status';
import { Stars } from '../../domain/progress/stars';
import type { LevelRepository } from '../ports/level-repository';
import type { LevelList, LevelSummary } from './level-summary';
import type { ProgressRepository } from '../ports/progress-repository';
import { caughtError, FailureCode, Result } from '../result';
import type { UseCase } from '../use-case';

// The request of `ListLevels`: the game and the figure that the player chose (S3-08 in #151).
// The figure is the `TopologyId` of the geometry family of the board.
export interface ListLevelsRequest {
  readonly gameId: GameId;
  readonly figure: TopologyId;
}

// Lists the levels of one game with their progress (APP-FR-02, docs/architecture/flows.md,
// issue #168). It writes nothing: it asks `LevelRepository` for the definitions
// of the game and `ProgressRepository` for the owner of the progress and the saved progress of the
// game of that owner (#46).
// - `LevelStatus.ofFigure()` of layer 1 gives the levels and their status (LVL-04, issue #524).
//   It keeps only the levels that are played on the chosen figure (S3-08), so a level of another
//   figure never locks a level of this figure. It follows the `order` of each level file,
//   not the order of the repository. A figure with no level gives an empty list.
// - The status of each level is completed, open or locked (S3-12, issue #326).
//   A level builder refuses a level of another figure, so a level of another figure
//   cannot start.
// - Apart from the levels, the response holds the id of each unavailable level of the game
//   that `LevelRepository.unavailable()` names (#307). Such a level has no figure, so every
//   figure of the game names it, and it is in no chain of open levels.
// - Only a completed level offers its leaderboard (LEA-05, APP-FR-14, #576). A level won
//   with zero stars is completed, so it offers its leaderboard too.
// - The response also holds the sum of the stars that the listed levels keep (#679). Only the
//   levels of the chosen figure count, so a level of another figure adds nothing.
// - It also holds the count of the completed levels of the chosen figure (#679), so the map
//   counts no level of its own.
// No exception leaves `execute()`. A port that throws gives a `list-failed` failure.
export class ListLevels implements UseCase<ListLevelsRequest, LevelList> {
  constructor(
    private readonly levels: LevelRepository,
    private readonly progress: ProgressRepository,
  ) {}

  async execute(request: ListLevelsRequest): Promise<Result<LevelList>> {
    try {
      const [levels, unavailable] = await Promise.all([
        this.levels.list(request.gameId),
        this.levels.unavailable(request.gameId),
      ]);
      const progress = await this.progress.load(await this.progress.owner(), request.gameId);
      const summaries = summariesOf(
        LevelStatus.ofFigure(levels, request.figure, progress),
        progress,
      );
      return Result.success({
        levels: summaries,
        unavailable,
        stars: starsOf(summaries),
        completed: completedOf(summaries),
      });
    } catch (thrown) {
      return Result.failure(caughtError(FailureCode.listFailed, thrown));
    }
  }
}

// One summary per level, in the order of `statuses`, with the status that
// `LevelStatus.ofFigure()` gives. The stars exist only for a level whose result the progress keeps.
// Only a completed level offers its leaderboard (LEA-05).
function summariesOf(
  statuses: readonly (readonly [LevelDefinition, LevelStatus])[],
  progress: GameProgress | undefined,
): LevelSummary[] {
  return statuses.map(([level, status]) => {
    const levelId = level.levelId();
    const stars = progress?.starsOf(levelId);
    const offersLeaderboard = status.equals(LevelStatus.completed);
    const summary = { levelId, status, offersLeaderboard };
    return stars === undefined ? summary : { ...summary, stars };
  });
}

// The sum of the stars of `summaries`. A level with no kept stars adds nothing.
function starsOf(summaries: readonly LevelSummary[]): Stars {
  return summaries.reduce(
    (sum, summary) => (summary.stars === undefined ? sum : sum.plus(summary.stars)),
    Stars.of(0),
  );
}

// The count of the levels of `summaries` whose status is completed.
function completedOf(summaries: readonly LevelSummary[]): AchievementCount {
  return AchievementCount.of(
    summaries.filter((summary) => summary.status.equals(LevelStatus.completed)).length,
  );
}
