import type { Leaderboard } from '../../../src/application/ports/leaderboard';
import { Stars } from '../../../src/domain/progress/stars';
import { ElapsedTime } from '../../../src/domain/shared/elapsed-time';
import { Moves } from '../../../src/domain/shared/moves';
import { Score } from '../../../src/domain/shared/score';

// Boards of the leaderboards (issue #495).

// A board of high scores with a shared rank: 1, 1, 3.
const SCORES: Leaderboard = {
  rows: [
    { rank: 1, username: 'ada', record: { kind: 'score', score: Score.of(2048) } },
    { rank: 1, username: 'grace', record: { kind: 'score', score: Score.of(2048) } },
    { rank: 3, username: 'linus', record: { kind: 'score', score: Score.of(512) } },
  ],
};

// A board of one level with one row.
const LEVEL: Leaderboard = {
  rows: [
    {
      rank: 1,
      username: 'ada',
      record: {
        kind: 'level',
        stars: Stars.of(3),
        moves: Moves.of(10),
        elapsed: ElapsedTime.ofMs(45000),
      },
    },
  ],
};

export const LeaderboardMother = {
  highScores: (): Leaderboard => SCORES,
  level: (): Leaderboard => LEVEL,
};
