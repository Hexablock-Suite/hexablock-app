import type { AchievementCount } from '../../domain/achievements/achievement-count';
import type { LevelId } from '../../domain/progress/level-id';
import type { LevelStatus } from '../../domain/progress/level-status';
import type { Stars } from '../../domain/progress/stars';

// One level in the list of levels: the plain response model of `ListLevels` (issue #168).
// It holds no `LevelDefinition`, so a presenter cannot build a level from it.
// `levelId` names the level, and a later start request names the level with it (#172).
// `stars` exists only for a completed level: the stars of the best result of the level,
// which can be zero. A use case never opens a domain object: the presenter of layer 3
// receives the text of the id and the number of the stars with `deliverTo()` (decision 29).
// `offersLeaderboard` says whether the level offers its leaderboard (LEA-05, #576).
// `ListLevels` decides it, so the presenter only shows the button.
export interface LevelSummary {
  readonly levelId: LevelId;
  readonly status: LevelStatus;
  readonly stars?: Stars;
  readonly offersLeaderboard: boolean;
}

// The plain response model of `ListLevels` (#307): one summary per level of the chosen figure,
// in order, and apart from them the id of each unavailable level of the game.
// An unavailable level has no figure and no order, so it has no status and no place in the
// chain of open levels. The player cannot start it.
// `stars` is the sum of the stars that the levels of the list keep (#679, STA-07): the stars of the
// game on the chosen figure, which the map shows for each world. A list with no completed level
// has zero stars. The total of the map is the sum of these sums, and `CountStars` owns it (STA-08).
// `completed` is the count of the completed levels of the list (#679), for the ribbon «Niveles
// N / M» of the map (LVL-18). It is an `AchievementCount`, the count with which the domain already
// counts won levels (`LevelsWon`), and it stays so while the question about the classes that hold a value (#632)
// is open. A level won with zero stars counts.
export interface LevelList {
  readonly levels: LevelSummary[];
  readonly unavailable: LevelId[];
  readonly stars: Stars;
  readonly completed: AchievementCount;
}
