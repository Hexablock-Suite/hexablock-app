import { LocalProgressRepository } from '../../../../src/adapters/local-progress-repository';
import { SessionManager } from '../../../../src/adapters/session-manager';
import { ProgressOwner } from '../../../../src/application/ports/progress-owner';
import type { Result } from '../../../../src/application/result';
import { Piece } from '../../../../src/domain/engine/board/piece';
import { BoardShape } from '../../../../src/domain/engine/geometry/board-shape';
import { CellNode, ShapeGroup } from '../../../../src/domain/engine/geometry/shape-node';
import { SquareGeometry } from '../../../../src/domain/engine/geometry/square-geometry';
import type { Session } from '../../../../src/application/ports/session';
import type { GameProgress } from '../../../../src/domain/progress/game-progress';
import type { GameResult, ProgressRecord } from '../../../../src/domain/progress/progress-model';
import { ElapsedTime } from '../../../../src/domain/shared/elapsed-time';
import type { GameId } from '../../../../src/domain/shared/game-id';
import { Moves } from '../../../../src/domain/shared/moves';
import { TopologyId } from '../../../../src/domain/shared/topology-id';
import { FitFactory } from '../../../../src/domain/variants/hexa-fit/fit-factory';
import { FitLevel } from '../../../../src/domain/variants/hexa-fit/fit-level';
import { FitStarThreshold } from '../../../../src/domain/variants/hexa-fit/fit-stars';
import { RegionSize } from '../../../../src/domain/engine/geometry/region-size';
import { GoalCount } from '../../../../src/domain/variants/hexa-sort/goal-count';
import { SortLevel } from '../../../../src/domain/variants/hexa-sort/sort-level';
import { SortFactory } from '../../../../src/domain/variants/hexa-sort/sort-factory';
import { SortStarThreshold } from '../../../../src/domain/variants/hexa-sort/sort-stars';
import { KeyValueStoreDouble, progressKeyOf } from '../../doubles/key-value-store-double';
import { SecretStoreDouble } from '../../doubles/secret-store-double';
import { ManualClock } from '../../engine/manual-clock';
import { sameContent } from '../../engine/progress-content';
import { square } from '../../engine/square-topology';
import { GameIdMother } from '../../mothers/game-id-mother';
import { A } from '../../variants/hexa-fit/fit-game';
import { linesFactory } from '../../variants/hexa-lines/lines-game';
import { mergeFactory } from '../../variants/hexa-merge/merge-game';
import { stack } from '../../variants/hexa-sort/sort-game';
import { TestingApi } from '../testing-api';
import { saveProgressOver } from '../wiring/progress-wiring';
import type { SavedProgress } from '../../../../src/application/progress/save-progress';

// A Fit level of one domino with two star thresholds: one move in 5 s or less gives one star,
// and one move in 2 s or less gives the second star (D22).
function fitWithStars(): FitFactory<ReturnType<typeof square>> {
  const domino = new Piece(
    new ShapeGroup([new CellNode(square(0, 0)), new CellNode(square(1, 0))]),
    A,
  );
  const star = (maxMoves: number, maxMs: number) =>
    FitStarThreshold.of({ maxMoves: Moves.of(maxMoves), maxElapsedMs: ElapsedTime.ofMs(maxMs) });
  return new FitFactory(
    new SquareGeometry(),
    FitLevel.of(
      TopologyId.square,
      BoardShape.of([square(0, 0), square(1, 0)]),
      [domino],
      [star(1, 5000), star(1, 2000)],
    ),
    new ManualClock(),
  );
}

// A Sort level whose stars count the moves (D22): 5 moves or fewer give one star, and 3 or fewer
// give the second star (#294).
function sortWithStars(): SortFactory<ReturnType<typeof square>> {
  return new SortFactory(
    new SquareGeometry(),
    SortLevel.fixed(RegionSize.of(2), GoalCount.of(5), [stack('red'), stack('blue')]).withStars([
      SortStarThreshold.of(Moves.of(5)),
      SortStarThreshold.of(Moves.of(3)),
    ]),
    new ManualClock(),
  );
}

// The Testing API of `SaveProgress` of Hexa Fit and of Hexa Lines (issue #495), and since #294 of
// Hexa Merge and Hexa Sort too, so each progress model answers its new record. The use cases share
// the real `LocalProgressRepository` over one store in memory.
export class SaveProgressTestingApi extends TestingApi<SavedProgress> {
  private readonly store = new KeyValueStoreDouble();
  private readonly sessions = new SessionManager(new SecretStoreDouble());
  private readonly repository = new LocalProgressRepository(this.store, this.sessions);
  private readonly saveFit = saveProgressOver(
    this.repository,
    fitWithStars().createProgressModel(),
    GameIdMother.fit(),
  );
  private readonly saveLines = saveProgressOver(
    this.repository,
    linesFactory().createProgressModel(),
    GameIdMother.lines(),
  );
  private readonly saveMerge = saveProgressOver(
    this.repository,
    mergeFactory().createProgressModel(),
    GameIdMother.merge(),
  );
  private readonly saveSort = saveProgressOver(
    this.repository,
    sortWithStars().createProgressModel(),
    GameIdMother.sort(),
  );
  private readonly noted = new Map<GameId, string | undefined>();
  private readonly givenAnswers: Result<SavedProgress>[] = [];
  private fit: GameProgress | undefined | 'not read' = 'not read';
  private lines: GameProgress | undefined | 'not read' = 'not read';

  givenAStoreThatRefusesEverySave(error: Error): this {
    this.store.failWrites(error);
    return this;
  }

  // The text that the device stores as the progress of `gameId`: of the player with no account, or
  // of the account of `session`, who is then the signed-in player.
  givenTheSavedText(gameId: GameId, text: string, session?: Session): this {
    return this.arrange(async () => {
      if (session !== undefined) await this.sessions.write(session);
      await this.store.set(progressKeyOf(gameId, session), text);
    });
  }

  // Saves one result of each game, and notes the two saved texts.
  givenTheSavedResults(fit: GameResult, lines: GameResult): this {
    return this.arrange(async () => {
      const fitAnswer = await this.saveFit.execute(fit);
      const linesAnswer = await this.saveLines.execute(lines);
      expect(fitAnswer.ok).toBe(true);
      expect(linesAnswer.ok).toBe(true);
      this.givenAnswers.push(fitAnswer, linesAnswer);
      for (const gameId of [GameIdMother.fit(), GameIdMother.lines()]) {
        this.noted.set(gameId, this.store.saved(progressKeyOf(gameId)));
      }
    });
  }

  givenAFitResultIsSaved(result: GameResult): this {
    return this.arrange(async () => {
      const answer = await this.saveFit.execute(result);
      expect(answer.ok).toBe(true);
      this.givenAnswers.push(answer);
    });
  }

  givenAFitResultFailsToSave(result: GameResult): this {
    return this.arrange(async () => {
      const answer = await this.saveFit.execute(result);
      expect(answer.ok).toBe(false);
      this.givenAnswers.push(answer);
    });
  }

  givenALinesResultIsSaved(result: GameResult): this {
    return this.arrange(async () => {
      const answer = await this.saveLines.execute(result);
      expect(answer.ok).toBe(true);
      this.givenAnswers.push(answer);
    });
  }

  givenAMergeResultIsSaved(result: GameResult): this {
    return this.arrange(async () => {
      const answer = await this.saveMerge.execute(result);
      expect(answer.ok).toBe(true);
      this.givenAnswers.push(answer);
    });
  }

  givenASortResultIsSaved(result: GameResult): this {
    return this.arrange(async () => {
      const answer = await this.saveSort.execute(result);
      expect(answer.ok).toBe(true);
      this.givenAnswers.push(answer);
    });
  }

  whenAFitResultIsSaved(result: GameResult): Promise<this> {
    return this.act(() => this.saveFit.execute(result));
  }

  whenALinesResultIsSaved(result: GameResult): Promise<this> {
    return this.act(() => this.saveLines.execute(result));
  }

  whenAMergeResultIsSaved(result: GameResult): Promise<this> {
    return this.act(() => this.saveMerge.execute(result));
  }

  whenASortResultIsSaved(result: GameResult): Promise<this> {
    return this.act(() => this.saveSort.execute(result));
  }

  // A new repository over the same store reads the progress, as after a restart.
  async thenTheProgressIsReadAfterARestart(): Promise<this> {
    await this.arranged();
    const restarted = new LocalProgressRepository(this.store);
    this.fit = await restarted.load(ProgressOwner.anonymous, GameIdMother.fit());
    this.lines = await restarted.load(ProgressOwner.anonymous, GameIdMother.lines());
    return this;
  }

  thenTheAnswersAre(...answers: Result<SavedProgress>[]): this {
    expect(this.results()).toEqual(answers);
    return this;
  }

  thenTheGivenAnswerCodesAre(...codes: string[]): this {
    expect(this.givenAnswers.map((result) => (result.ok ? 'success' : result.error.code))).toEqual(
      codes,
    );
    return this;
  }

  thenTheGivenCausesAreRangeErrors(...expected: (boolean | undefined)[]): this {
    expect(
      this.givenAnswers.map((result) =>
        result.ok ? undefined : result.error.cause instanceof RangeError,
      ),
    ).toEqual(expected);
    return this;
  }

  thenTheGivenAnswersAre(...answers: Result<SavedProgress>[]): this {
    expect(this.givenAnswers).toEqual(answers);
    return this;
  }

  // Whether the answer of each save says that the progress keeps a new record (#294).
  thenTheNewRecordAnswersAre(...expected: boolean[]): this {
    expect(this.results().map((result) => result.ok && result.value?.newRecord)).toEqual(expected);
    return this;
  }

  thenTheAnswerCodesAre(...codes: string[]): this {
    expect(this.results().map((result) => (result.ok ? 'success' : result.error.code))).toEqual(
      codes,
    );
    return this;
  }

  // Whether the cause of each failure is a `RangeError`.
  thenTheCausesAreRangeErrors(...expected: boolean[]): this {
    expect(
      this.results().map((result) =>
        result.ok ? undefined : result.error.cause instanceof RangeError,
      ),
    ).toEqual(expected);
    return this;
  }

  thenTheCauseIs(thrown: unknown): this {
    expect(this.error().cause).toBe(thrown);
    return this;
  }

  thenTheCauseIsAn(type: new (...args: never[]) => Error): this {
    expect(this.error().cause).toBeInstanceOf(type);
    return this;
  }

  thenNothingIsSavedFor(gameId: GameId): this {
    expect(this.store.saved(progressKeyOf(gameId))).toBeUndefined();
    return this;
  }

  thenTheSavedTextIs(gameId: GameId, text: string, session?: Session): this {
    expect(this.store.saved(progressKeyOf(gameId, session))).toBe(text);
    return this;
  }

  thenTheNotedTextIsKept(gameId: GameId): this {
    expect(this.store.saved(progressKeyOf(gameId))).toBe(this.noted.get(gameId));
    return this;
  }

  thenTheFitProgressKeeps(record: ProgressRecord): this {
    expect(this.readOf(this.fit)?.keeps(record)).toBe(true);
    return this;
  }

  thenTheFitProgressDoesNotKeep(record: ProgressRecord): this {
    expect(this.readOf(this.fit)?.keeps(record)).toBe(false);
    return this;
  }

  thenTheLinesProgressKeeps(record: ProgressRecord): this {
    expect(this.readOf(this.lines)?.keeps(record)).toBe(true);
    return this;
  }

  thenTheLinesProgressDoesNotKeep(record: ProgressRecord): this {
    expect(this.readOf(this.lines)?.keeps(record)).toBe(false);
    return this;
  }

  thenTheFitProgressIs(expected: GameProgress): this {
    const fit = this.readOf(this.fit);
    expect(fit !== undefined && sameContent(fit, expected)).toBe(true);
    return this;
  }

  thenTheLinesProgressIs(expected: GameProgress): this {
    const lines = this.readOf(this.lines);
    expect(lines !== undefined && sameContent(lines, expected)).toBe(true);
    return this;
  }

  thenThereIsNoFitProgress(): this {
    expect(this.fit).toBeUndefined();
    return this;
  }

  private readOf(progress: GameProgress | undefined | 'not read'): GameProgress | undefined {
    if (progress === 'not read') throw new RangeError('The progress was not read.');
    return progress;
  }
}
