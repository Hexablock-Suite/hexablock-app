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
function fitLevel(
  levelId: string,
  stars: number,
  moves: number,
  ms?: number,
  score = 0,
): ProgressRecord {
  return ProgressRecord.of({
    gameId: GameIdMother.fit(),
    score: Score.of(score),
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

// A progress of `gameId` with a won result, with no moves, for each pair of a level id and its
// stars.
function withStars(gameId: GameId, ...kept: readonly (readonly [string, number])[]): GameProgress {
  const progress = GameProgress.start(gameId);
  for (const [levelId, stars] of kept) {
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

// The result of one play of the level `levelId` of `gameId` (issue #811). With no `ms`, it has
// no time.
function levelResult(
  gameId: GameId,
  levelId: string,
  moves: number,
  ms?: number,
  score = 0,
): GameResult {
  return GameResult.of({
    gameId,
    score: Score.of(score),
    moves: Moves.of(moves),
    levelId: LevelId.of(levelId),
    ...(ms === undefined ? {} : { elapsedMs: ElapsedTime.ofMs(ms) }),
  });
}

// The result of one play of the Fit level `fit-01`.
function fitResult(moves: number, ms?: number, score = 0): GameResult {
  return levelResult(GameIdMother.fit(), 'fit-01', moves, ms, score);
}

// The result of one won play of the Sort level `sort-01`, with no time.
function sortResult(moves: number): GameResult {
  return levelResult(GameIdMother.sort(), 'sort-01', moves);
}

// The result of one play of four moves, with no level, of a game with a high score.
function scoreResult(gameId: GameId, score: number): GameResult {
  return GameResult.of({ gameId, score: Score.of(score), moves: Moves.of(4) });
}

export const ProgressMother = {
  fitLevel,
  fit,
  won,
  withStars,
  highScore,
  scored,
  copyOf,
  endlessResult,
  levelResult,
  fitResult,
  sortResult,
  scoreResult,
};
