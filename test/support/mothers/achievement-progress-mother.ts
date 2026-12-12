import type { CountMoveEventRequest } from '../../../src/application/achievements/count-move-event';
import { AchievementCount } from '../../../src/domain/achievements/achievement-count';
import { AchievementCounters } from '../../../src/domain/achievements/achievement-counters';
import { GameProgress } from '../../../src/domain/progress/game-progress';
import { LevelId } from '../../../src/domain/progress/level-id';
import { ProgressRecord } from '../../../src/domain/progress/progress-model';
import { Stars } from '../../../src/domain/progress/stars';
import type { GameId } from '../../../src/domain/shared/game-id';
import { Moves } from '../../../src/domain/shared/moves';
import { Score } from '../../../src/domain/shared/score';
import { StackCleared } from '../../../src/domain/variants/hexa-sort/stack-cleared';
import { TileCount } from '../../../src/domain/variants/hexa-sort/tile-count';
import { MATCH_ID } from '../engine/match-id';
import { GameIdMother } from './game-id-mother';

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

// The event of one cleared stack of 6 tiles, with the id of its game. It is one goal of Hexa Sort.
function sortGoal(): CountMoveEventRequest {
  const gameId = GameIdMother.sort();
  return { gameId, event: new StackCleared(gameId, MATCH_ID, 'a cell', TileCount.of(6)) };
}

export const AchievementProgressMother = { wonInThreeMoves, counters, sortGoal };
