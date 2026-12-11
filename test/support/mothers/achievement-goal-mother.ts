import { AchievementCount } from '../../../src/domain/achievements/achievement-count';
import {
  BestCountReached,
  EveryLevelWon,
  LevelsWon,
  TotalCountReached,
} from '../../../src/domain/achievements/achievement-goal';
import type { GameId } from '../../../src/domain/shared/game-id';

// The goals of the achievements (issue #811). A case names a goal by its game and its count,
// so it imports no class of `src/domain/`.
export const AchievementGoalMother = {
  // «Win `count` levels of the game».
  levelsWon: (gameId: GameId, count: number) => LevelsWon.of(gameId, AchievementCount.of(count)),
  // «Win every level of the game».
  everyLevelWon: (gameId: GameId) => EveryLevelWon.of(gameId),
  // The best count of the game reaches `count`.
  bestCount: (gameId: GameId, count: number) =>
    BestCountReached.of(gameId, AchievementCount.of(count)),
  // The total of the game reaches `count`.
  totalCount: (gameId: GameId, count: number) =>
    TotalCountReached.of(gameId, AchievementCount.of(count)),
};
