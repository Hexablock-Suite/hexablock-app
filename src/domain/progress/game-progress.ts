import type { GameId } from '../shared/game-id';
import type { LevelId } from './level-id';
import type { ProgressRecord } from './progress-model';
import { Score } from '../shared/score';
import type { Stars } from './stars';

// The local progress of one game (S3-04, issue #156): its high score and the best result
// of each of its levels. It mirrors the progress of the backend (DS-5), so a sync maps one to one.
// It has identity (classes.md decision 52): its identity is the id of its game,
// because the device keeps one progress per game. Two progresses are equal when they belong
// to one game, whatever they keep.
// A progress model records each result in it (`IProgressModel`).
// The progress takes only the records of its own game (APP-FR-09, issue #372).
// `recordScore()` and `recordLevel()` throw a RangeError for a record of another game,
// and the progress stays as it was. The progress asks the record with `isOfGame()`.
// A high score has no level id, and a level result has a level id and stars (issue #522).
// The two operations refuse any other record in the same way. The progress asks the record
// with `hasLevelId()` and `isLevelResult()`.
// `mergeWith()` merges another progress of the game in the same way (issue #46).
// `withTimedResultsOnly()` gives a new progress with only the level results that hold a time (#574).
// The progress asks each record whether it `improves()` the stored record.
// So it keeps the best record by the order of DS-4 and DS-12, and a tie keeps the stored record.
// `recordScore()` and `recordLevel()` answer whether the record is a new record (#294), so the
// result sign shows «¡Nuevo récord!». `mergeWith()` and `withTimedResultsOnly()` ignore it.
// Every field is private. A repository of the edge receives the fields through `deliverTo()`
// (issue #164). It builds a saved progress again with `start()`, `recordScore()`
// and `recordLevel()`, so the progress keeps its rules when it comes back from storage.
export class GameProgress {
  private highScore: ProgressRecord | undefined = undefined;
  // One record per level, in the order of the first result of each level.
  // A game has few levels, so `recordLevel()` finds the record of a level in this list.
  private readonly levels: ProgressRecord[] = [];

  private constructor(private readonly gameId: GameId) {}

  // A new progress of the game `gameId`, with no high score and no level result.
  static start(gameId: GameId): GameProgress {
    return new GameProgress(gameId);
  }

  // Two progresses are equal when they belong to one game.
  equals(other: GameProgress): boolean {
    return this.gameId.equals(other.gameId);
  }

  // Keeps `record` as the high score when it improves the stored high score,
  // or when the progress has no high score yet.
  // It answers whether the score of `record` is a new record: higher than the stored high score,
  // or above 0 when the progress has none, as the score sign shows a best of 0 then (#294, #678).
  // So a first game that scores nothing keeps its high score of 0 and is no new record.
  // It refuses a record of another game and a record with a level id.
  // Each refusal throws a RangeError, and the progress stays as it was.
  recordScore(record: ProgressRecord): boolean {
    this.refuseAnotherGame(record);
    if (record.hasLevelId()) {
      throw new RangeError('A high score has no level id.');
    }
    const best = this.bestScore() ?? Score.of(0);
    if (this.highScore === undefined || record.improves(this.highScore)) {
      this.highScore = record;
    }
    return record.scoreOfPlay().isHigherThan(best);
  }

  // Keeps `record` as the result of its level when it improves the stored result of that level,
  // or when the level has no result yet. It answers whether it kept `record`: the first result of
  // a level and a better one are new records, and a worse result or a tie is not (#294).
  // It refuses a record of another game and a record with no level id or no stars.
  // Each refusal throws a RangeError, and the progress stays as it was.
  recordLevel(record: ProgressRecord): boolean {
    this.refuseAnotherGame(record);
    if (!record.isLevelResult()) {
      throw new RangeError('A level result needs a level id and stars.');
    }
    const index = this.levels.findIndex((stored) => stored.isForSameLevelAs(record));
    const stored = this.levels[index];
    if (stored === undefined) {
      this.levels.push(record);
      return true;
    }
    if (!record.improves(stored)) return false;
    this.levels[index] = record;
    return true;
  }

  // Merges `other`, a progress of the same game, into this progress (issue #46, D27).
  // The sync merges the answer of the backend with it, and the first sign-in merges the progress
  // played with no account. Each record of `other` goes through `recordScore()` or
  // `recordLevel()`, so the best record stays by the rule of DS-12, and a tie keeps the record
  // of this progress. `other` does not change.
  // A progress of another game throws a RangeError, and this progress stays as it was.
  mergeWith(other: GameProgress): void {
    if (!this.equals(other)) {
      throw new RangeError('A progress merges only a progress of its own game.');
    }
    if (other.highScore !== undefined) this.recordScore(other.highScore);
    for (const record of other.levels) this.recordLevel(record);
  }

  // A new progress of the same game, with the same high score and only the level results that
  // hold a time (SYN-05, #574). The backend asks for the time of each level result (DS-5),
  // so `SyncProgress` sends this progress. This progress does not change, so a result with
  // no time stays on the device. Each record goes through `recordScore()` or `recordLevel()`.
  withTimedResultsOnly(): GameProgress {
    const timed = GameProgress.start(this.gameId);
    if (this.highScore !== undefined) timed.recordScore(this.highScore);
    for (const record of this.levels) {
      if (record.hasTime()) timed.recordLevel(record);
    }
    return timed;
  }

  // Tells if the progress keeps `record` as its high score or as the result of its level.
  // No code of `src/` calls it. classes.md decision 26 records this exception.
  // It is the one query that tells whether the progress keeps a record.
  // So every field of the progress stays private.
  keeps(record: ProgressRecord): boolean {
    return (
      this.highScore?.equals(record) === true || this.levels.some((stored) => stored.equals(record))
    );
  }

  // The stars of the best result of the level `levelId`, or `undefined` when the progress
  // keeps no result of that level. A level won with zero stars gives zero stars.
  // The list of levels asks it for each level (#168).
  starsOf(levelId: LevelId): Stars | undefined {
    for (const stored of this.levels) {
      const stars = stored.starsOf(levelId);
      if (stars !== undefined) return stars;
    }
    return undefined;
  }

  // The score of the high score, or `undefined` when the progress keeps no high score.
  // `LoadProgress` asks it for the read record of the game selector map (#519).
  bestScore(): Score | undefined {
    return this.highScore?.scoreOfPlay();
  }

  // Throws a RangeError when `record` is a record of another game.
  // The check is the same for every game, so the engine does not branch on the game (APP-NFR-08).
  private refuseAnotherGame(record: ProgressRecord): void {
    const ofThisGame = record.isOfGame(this.gameId);
    if (!ofThisGame) {
      throw new RangeError('A progress records only the results of its own game.');
    }
  }

  // Gives the game id, the high score and the record of each level to `receiver`.
  // It returns nothing. A progress with no high score gives `undefined` for it.
  // The levels come in the order of the first result of each level, in a new list,
  // so the receiver cannot change the progress. Only a repository of the edge calls it
  // (rule R-no-delivery-call).
  deliverTo(receiver: GameProgressReceiver): void {
    receiver.receive(this.gameId, this.highScore, [...this.levels]);
  }
}

// The receiver of the data of a `GameProgress`. A repository of the edge implements it,
// for example to save the progress (issue #164). No code of `src/domain/`
// or `src/application/` calls `deliverTo()` (rule R-no-delivery-call).
export interface GameProgressReceiver {
  receive(
    gameId: GameId,
    highScore: ProgressRecord | undefined,
    levels: readonly ProgressRecord[],
  ): void;
}
