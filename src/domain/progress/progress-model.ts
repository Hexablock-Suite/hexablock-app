import type { ElapsedTime } from '../shared/elapsed-time';
import type { GameId } from '../shared/game-id';
import type { GameProgress } from './game-progress';
import type { LevelId } from './level-id';
import type { IStarsByMoves, IStarsByMovesAndTime } from './level-progress';
import type { Moves } from '../shared/moves';
import type { Score } from '../shared/score';
import type { Stars } from './stars';

// The result of one finished game. It is immutable (view 4).
// It has two ways to build (D26, decision 61). `of()` builds the result of a level:
// a level counts its moves, and a timed level also gives its time.
// `endless()` builds the result of a game with no levels, Lines and Merge: they count no moves,
// so the result keeps the game and the score only.
// `levelId` exists only for games with levels, and `elapsedMs` only for timed games.
// Every field is an immutable class that checks its own value (classes.md decisions 41 and 42).
// So the result has no check of its own: a `Score`, `Moves`, a `LevelId` and an `ElapsedTime`
// are valid when they exist.
// Every field is private (issue #240). A progress model asks `recordWith()` for its record.
export class GameResult {
  private constructor(
    private readonly gameId: GameId,
    private readonly score: Score,
    private readonly moves?: Moves,
    private readonly levelId?: LevelId,
    private readonly elapsedMs?: ElapsedTime,
  ) {}

  static of(values: {
    gameId: GameId;
    score: Score;
    moves: Moves;
    levelId?: LevelId;
    elapsedMs?: ElapsedTime;
  }): GameResult {
    return new GameResult(
      values.gameId,
      values.score,
      values.moves,
      values.levelId,
      values.elapsedMs,
    );
  }

  // The result of a game with no levels: its game and its final score (D26).
  static endless(values: { gameId: GameId; score: Score }): GameResult {
    return new GameResult(values.gameId, values.score);
  }

  // Two results are equal when every field is equal.
  // The game id comes last, so no condition of this method depends on it (APP-NFR-08).
  equals(other: GameResult): boolean {
    return (
      this.score.equals(other.score) &&
      sameOptional(this.moves, other.moves, (left, right) => left.equals(right)) &&
      sameOptional(this.levelId, other.levelId, (left, right) => left.equals(right)) &&
      sameOptional(this.elapsedMs, other.elapsedMs, (left, right) => left.equals(right)) &&
      this.gameId.equals(other.gameId)
    );
  }

  // The level of the play of this result. The result of a game with no levels has none.
  // `SaveProgress` asks for it, to take the played copy of that level (STA-06, #523).
  levelOfPlay(): LevelId | undefined {
    return this.levelId;
  }

  // The record that a progress model keeps for this result: the game id, the score and
  // the level id of the result, with `stars`. A model of a game with no levels gives no stars.
  // A model of a game with levels counts the stars of the level. Then the record also keeps
  // the moves and the time of the play (issue #156): DS-4 ranks two plays of a level by them,
  // and DS-5 sends a level result with them.
  recordWith(stars?: Stars): ProgressRecord {
    if (stars === undefined) {
      return ProgressRecord.of({ gameId: this.gameId, score: this.score, levelId: this.levelId });
    }
    return ProgressRecord.of({
      gameId: this.gameId,
      score: this.score,
      levelId: this.levelId,
      stars,
      moves: this.moves,
      elapsedMs: this.elapsedMs,
    });
  }

  // The stars that `level`, whose stars count the moves only, gives to the play of this result.
  // The result gives its moves to the level, and the level answers.
  // An endless result has no moves, so it throws a RangeError.
  starsByMoves(level: IStarsByMoves): Stars {
    return level.starsFor(this.levelMoves());
  }

  // The stars that `level`, a timed level, gives to the play of this result.
  // The result gives its moves and its time to the level, and the level answers.
  // An endless result has no moves, so it throws a RangeError.
  // A timed level always gives its time, so a result with no time throws a RangeError too.
  starsByMovesAndTime(level: IStarsByMovesAndTime): Stars {
    const moves = this.levelMoves();
    if (this.elapsedMs === undefined) {
      throw new RangeError('A timed level counts its stars only with the time of the play.');
    }
    return level.starsFor(moves, this.elapsedMs);
  }

  // The moves of the play of a level. An endless result has none, so it throws a RangeError.
  private levelMoves(): Moves {
    if (this.moves === undefined) {
      throw new RangeError('An endless result has no moves, so no level counts its stars.');
    }
    return this.moves;
  }
}

// What a progress model keeps for one game or one level. It is immutable.
// The record of a game with no levels keeps the game id and the score: the high score.
// The record of a level also keeps the level id, the stars, the moves and the time of its play,
// the fields of a level result in DS-5 (issue #156). A level with no timer has no time.
// Every field is an immutable class that checks its own value (classes.md decisions 41 and 42).
// So the record has no check of its own: a `Score`, a `LevelId`, `Stars`, `Moves`
// and an `ElapsedTime` are valid when they exist.
// Every field is private (issue #240). A progress keeps the best record with `improves()`.
// A progress asks `isOfGame()` before it records a record, so it keeps only the records
// of its own game (issue #372).
// A repository of the edge receives the fields through `deliverTo()` (issue #164).
export class ProgressRecord {
  private constructor(
    private readonly gameId: GameId,
    private readonly score: Score,
    private readonly levelId?: LevelId,
    private readonly stars?: Stars,
    private readonly moves?: Moves,
    private readonly elapsedMs?: ElapsedTime,
  ) {}

  static of(values: {
    gameId: GameId;
    score: Score;
    levelId?: LevelId;
    stars?: Stars;
    moves?: Moves;
    elapsedMs?: ElapsedTime;
  }): ProgressRecord {
    return new ProgressRecord(
      values.gameId,
      values.score,
      values.levelId,
      values.stars,
      values.moves,
      values.elapsedMs,
    );
  }

  // Two records are equal when every field is equal.
  // The game id comes last, so no condition of this method depends on it (APP-NFR-08).
  equals(other: ProgressRecord): boolean {
    return (
      this.score.equals(other.score) &&
      sameOptional(this.levelId, other.levelId, (left, right) => left.equals(right)) &&
      sameOptional(this.stars, other.stars, (left, right) => left.equals(right)) &&
      sameOptional(this.moves, other.moves, (left, right) => left.equals(right)) &&
      sameOptional(this.elapsedMs, other.elapsedMs, (left, right) => left.equals(right)) &&
      this.gameId.equals(other.gameId)
    );
  }

  // Tells if this record is a record of the game `gameId`.
  // A record with no level id, as in Lines and Merge, has a game too.
  isOfGame(gameId: GameId): boolean {
    return this.gameId.equals(gameId);
  }

  // Tells if this record and `other` are the results of one level.
  // Two records with no level id are of one game with no levels.
  isForSameLevelAs(other: ProgressRecord): boolean {
    return sameOptional(this.levelId, other.levelId, (left, right) => left.equals(right));
  }

  // Tells if this record has a level id. A high score has none.
  hasLevelId(): boolean {
    return this.levelId !== undefined;
  }

  // Tells if this record holds the time of its play.
  // A high score holds none, and a level with no timer gives none (SYN-05, #574).
  hasTime(): boolean {
    return this.elapsedMs !== undefined;
  }

  // Tells if this record has what each level result needs: a level id and stars.
  isLevelResult(): boolean {
    return this.hasLevelId() && this.stars !== undefined;
  }

  // The stars of this record when it is the result of the level `levelId`.
  // The record of another level and the record of a game with no levels give `undefined`.
  // A progress asks each of its records for the stars of a level (#168).
  starsOf(levelId: LevelId): Stars | undefined {
    return this.levelId?.equals(levelId) === true ? this.stars : undefined;
  }

  // The score of the play that this record keeps.
  // A progress asks its high score for it (#519).
  scoreOfPlay(): Score {
    return this.score;
  }

  // Tells if this record is better than `other`, the stored record of the same game or level.
  // A game with no levels ranks by its score: a higher score is better.
  // A level ranks by the order of DS-4 and DS-12: more stars win; on equal stars, fewer moves
  // win; on equal moves, less time wins. A record with no moves or no time ties on that step.
  // A level with no timer has no time, so equal stars and equal moves are a full tie.
  // A tie keeps `other`, so a player never loses a best result.
  improves(other: ProgressRecord): boolean {
    if (this.stars === undefined || other.stars === undefined) {
      return this.score.isHigherThan(other.score);
    }
    return (
      ranked(this.stars, other.stars, (left, right) => left.isMoreThan(right)) ??
      ranked(this.moves, other.moves, (left, right) => left.isFewerThan(right)) ??
      ranked(this.elapsedMs, other.elapsedMs, (left, right) => left.isShorterThan(right)) ??
      false
    );
  }

  // Gives the domain objects of this record to `receiver`. It returns nothing.
  // A record of a game with no levels gives no level id, no stars, no moves and no time.
  // Only a repository of the edge calls it (rule R-no-delivery-call).
  deliverTo(receiver: ProgressRecordReceiver): void {
    receiver.receive(this.gameId, this.score, this.levelId, this.stars, this.moves, this.elapsedMs);
  }
}

// The receiver of the domain objects of a `ProgressRecord`. A repository of the edge
// implements it, for example to save the record (issue #164). No code of `src/domain/`
// or `src/application/` calls `deliverTo()` (rule R-no-delivery-call).
export interface ProgressRecordReceiver {
  receive(
    gameId: GameId,
    score: Score,
    levelId: LevelId | undefined,
    stars: Stars | undefined,
    moves: Moves | undefined,
    elapsedMs: ElapsedTime | undefined,
  ): void;
}

// Compares two optional domain objects with `same`, the `equals()` of their class.
// A game with no levels has no level id and no stars, and a game with no timer has no time.
// Two missing values are equal. A missing value and a present value are different.
function sameOptional<T>(
  left: T | undefined,
  right: T | undefined,
  same: (left: T, right: T) => boolean,
): boolean {
  if (left === undefined || right === undefined) return left === right;
  return same(left, right);
}

// One step of the order of DS-4. `better` is the comparison of the domain objects of the step.
// It tells if `left` is better than `right`. It gives `undefined` when neither value is better
// or when one value is missing, so the next step decides.
function ranked<T>(
  left: T | undefined,
  right: T | undefined,
  better: (left: T, right: T) => boolean,
): boolean | undefined {
  if (left === undefined || right === undefined) return undefined;
  if (better(left, right)) return true;
  if (better(right, left)) return false;
  return undefined;
}

// Strategy (statement §3.3, §5.1): how a game turns a result into progress.
// The variant factory picks the model (classes.md decision 31).
// One contract serves both models, and a model takes any `GameResult` (issue #635). The reason:
// the engine, `StartGame`, `PlayedCopy` and `SaveProgress` serve every variant through one type, so
// no one of them names a kind of result, and `GameResult` is one immutable class with two builders
// (`of()` and `endless()`). A result that does not fit the model fails when it is saved: a level
// model throws a RangeError for a result with no moves or no time, and `GameProgress` throws one
// for a high score with a level id. `SaveProgress` turns that error into a `save-failed` failure
// and writes nothing. The root pairs the kinds: the variant factory gives the model, and
// the kind of the registry entry, `RegisteredGame.kind`, gives the end of the game that builds the
// result (#808).
// `record()` records `result` in `progress`, the progress of the game of the result.
// The progress has identity, so `record()` changes it in place.
// The protected step `apply()` of `BaseGameRules` also changes a state in place.
// A model of a game with no levels records the high score,
// and a model of a game with levels records the result of the level.
// `record()` answers whether the progress keeps the result as a new record: the answer of
// `recordScore()` or `recordLevel()` (#294). So `SaveProgress` tells the result sign about it.
export interface IProgressModel {
  record(result: GameResult, progress: GameProgress): boolean;
}
