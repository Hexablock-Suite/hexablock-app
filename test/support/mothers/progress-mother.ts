import { GameProgress } from '../../../src/domain/progress/game-progress';
import { LevelId } from '../../../src/domain/progress/level-id';
import { GameResult, ProgressRecord } from '../../../src/domain/progress/progress-model';
import { Stars } from '../../../src/domain/progress/stars';
import { ElapsedTime } from '../../../src/domain/shared/elapsed-time';
import type { GameId } from '../../../src/domain/shared/game-id';
import { Moves } from '../../../src/domain/shared/moves';
import { Score } from '../../../src/domain/shared/score';
import { contentOf } from '../engine/progress-content';
import { GameIdMother } from './game-id-mother';

// Records, progresses and results of the progress aggregate (issue #495).

// A result of a level of Hexa Fit. With no `ms`, it has no time, as a result saved before #46.
function fitLevel(levelId: string, stars: number, moves: number, ms?: number): ProgressRecord {
  return ProgressRecord.of({
    gameId: GameIdMother.fit(),
    score: Score.of(0),
    levelId: LevelId.of(levelId),
    stars: Stars.of(stars),
    moves: Moves.of(moves),
    ...(ms === undefined ? {} : { elapsedMs: ElapsedTime.ofMs(ms) }),
  });
}

// A progress of Hexa Fit with the level results `records`.
function fit(...records: ProgressRecord[]): GameProgress {
  const progress = GameProgress.start(GameIdMother.fit());
  for (const record of records) progress.recordLevel(record);
  return progress;
}

// A progress of `gameId` with a won result of `stars` stars, with no moves, for each level.
function won(gameId: GameId, stars: number, ...levelIds: string[]): GameProgress {
  const progress = GameProgress.start(gameId);
  for (const levelId of levelIds) {
    progress.recordLevel(
      ProgressRecord.of({
        gameId,
        score: Score.of(0),
        levelId: LevelId.of(levelId),
        stars: Stars.of(stars),
      }),
    );
  }
  return progress;
}

// A high score record of a game with no levels.
function highScore(score: number, gameId: GameId = GameIdMother.lines()): ProgressRecord {
  return ProgressRecord.of({ gameId, score: Score.of(score) });
}

// A progress of a game with no levels with the high score `score`.
function scored(score: number, gameId: GameId = GameIdMother.lines()): GameProgress {
  const progress = GameProgress.start(gameId);
  progress.recordScore(highScore(score, gameId));
  return progress;
}

// A copy, so a later change of `progress` does not change the copy.
function copyOf(progress: GameProgress): GameProgress {
  const copy = GameProgress.start(contentOf(progress).gameId);
  copy.mergeWith(progress);
  return copy;
}

// The result of one match of a game with no levels.
function endlessResult(gameId: GameId, score: number): GameResult {
  return GameResult.endless({ gameId, score: Score.of(score) });
}

export const ProgressMother = { fitLevel, fit, won, highScore, scored, copyOf, endlessResult };
