import type { FinishGameRequest } from '../../../src/application/game/finish-game';
import { Outcome } from '../../../src/domain/engine/events/outcome';
import { LevelId } from '../../../src/domain/progress/level-id';
import { ElapsedTime } from '../../../src/domain/shared/elapsed-time';
import { Moves } from '../../../src/domain/shared/moves';
import { Score } from '../../../src/domain/shared/score';

// The ends of a game that `FinishGame` gets (#862). An end of a level names its level, its moves
// and its time. An end of a game with no levels names only its score.

const levelEnd = (outcome: Outcome, levelId: string, moves: number): FinishGameRequest => ({
  outcome,
  score: Score.of(0),
  levelId: LevelId.of(levelId),
  moves: Moves.of(moves),
  elapsedMs: ElapsedTime.ofMs(1000),
});

export const GameEndMother = {
  // The play of 2 moves gets the three stars of an invented Fit level.
  wonLevel: (levelId: string): FinishGameRequest => levelEnd(Outcome.victory, levelId, 2),
  lostLevel: (levelId: string): FinishGameRequest => levelEnd(Outcome.gameOver, levelId, 5),
  wonGame: (score: number): FinishGameRequest => ({
    outcome: Outcome.victory,
    score: Score.of(score),
  }),
  lostGame: (score: number): FinishGameRequest => ({
    outcome: Outcome.gameOver,
    score: Score.of(score),
  }),
};
