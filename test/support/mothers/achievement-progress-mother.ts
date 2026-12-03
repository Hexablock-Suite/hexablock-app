import { AchievementCount } from '../../../src/domain/achievements/achievement-count';
import { AchievementCounters } from '../../../src/domain/achievements/achievement-counters';
import { GameProgress } from '../../../src/domain/progress/game-progress';
import { LevelId } from '../../../src/domain/progress/level-id';
import { ProgressRecord } from '../../../src/domain/progress/progress-model';
import { Stars } from '../../../src/domain/progress/stars';
import type { GameId } from '../../../src/domain/shared/game-id';
import { Moves } from '../../../src/domain/shared/moves';
import { Score } from '../../../src/domain/shared/score';

// The data that the goals of the achievements read (issue #495).

// A progress of `gameId` with a result of each level of `levelIds`, with `stars` stars and 3 moves.
function wonInThreeMoves(gameId: GameId, levelIds: readonly string[], stars: number): GameProgress {
  const progress = GameProgress.start(gameId);
  for (const levelId of levelIds) {
    progress.recordLevel(
      ProgressRecord.of({
        gameId,
        score: Score.of(0),
        levelId: LevelId.of(levelId),
        stars: Stars.of(stars),
        moves: Moves.of(3),
      }),
    );
  }
  return progress;
}

// The counters of `gameId` with the best count `best` and the total `total`.
function counters(gameId: GameId, best: number, total: number): AchievementCounters {
  const counted = AchievementCounters.start(gameId);
  counted.recordBest(AchievementCount.of(best));
  counted.addToTotal(AchievementCount.of(total));
  return counted;
}

export const AchievementProgressMother = { wonInThreeMoves, counters };
