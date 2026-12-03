import type { Stars } from '../../domain/progress/stars';
import type { ElapsedTime } from '../../domain/shared/elapsed-time';
import type { Moves } from '../../domain/shared/moves';
import type { Score } from '../../domain/shared/score';

// The record of one row. `kind` tells the three records apart:
// - `score`: the high score of the player on the board of a game that keeps a score, Lines and
//   Merge (S3-03).
// - `standing`: the totals of the level results of the player on the board of a game with levels,
//   Fit and Sort (S3-03). `levelsCompleted` is the number of levels with a result.
// - `level`: the best result of the player on the board of one level (DS-4).
export type LeaderboardRecord =
  | { readonly kind: 'score'; readonly score: Score }
  | {
      readonly kind: 'standing';
      readonly stars: Stars;
      readonly levelsCompleted: number;
      readonly moves: Moves;
      readonly elapsed: ElapsedTime;
    }
  | {
      readonly kind: 'level';
      readonly stars: Stars;
      readonly moves: Moves;
      readonly elapsed: ElapsedTime;
    };

// One row of a board (APP-FR-14). `rank` is the rank that the backend gives: a full tie shares a
// rank, and the next rank skips (1, 1, 3). `username` is the name of the account (hexablock-api#230).
export interface LeaderboardRow {
  readonly rank: number;
  readonly username: string;
  readonly record: LeaderboardRecord;
}

// One board of hexablock-api (APP-FR-14, issue #47, classes.md decision 67). It is the plain
// response model of `GetGlobalLeaderboard` and `GetLevelLeaderboard`. The backend ranks the rows
// (S3-03, DS-4), so the rows keep the order and the ranks of the backend. The app never sorts
// them and never computes a rank.
export interface Leaderboard {
  readonly rows: readonly LeaderboardRow[];
}
