import type { MoveResult } from '../../../../src/application/game/move-result';
import type { Outcome } from '../../../../src/domain/engine/events/outcome';
import { square } from '../../engine/square-topology';
import { PlaceFitPiece } from '../../../../src/domain/variants/hexa-fit/fit-move';
import { PieceId } from '../../../../src/domain/variants/hexa-fit/piece-id';
import { Turns } from '../../../../src/domain/engine/geometry/turns';
import { GameResult } from '../../../../src/domain/progress/progress-model';
import { ElapsedTime } from '../../../../src/domain/shared/elapsed-time';
import { Moves } from '../../../../src/domain/shared/moves';
import type { FitView } from '../../../../src/domain/variants/hexa-fit/fit-state';
import { valueOf } from '../../application/game-use-cases';
import { ManualClock } from '../../engine/manual-clock';
import { delivered } from '../../engine/value-receiver';
import { GameIdMother } from '../../mothers/game-id-mother';
import { GameMoveMother } from '../../mothers/game-move-mother';
import { threeDominoFitFactory } from '../../variants/hexa-fit/fit-game';
import { linesFactory } from '../../variants/hexa-lines/lines-game';
import { mergeFactory } from '../../variants/hexa-merge/merge-game';
import { sortFactory } from '../../variants/hexa-sort/sort-game';
import { fitViewData } from '../../variants/view-data';
import { TestingApi } from '../testing-api';
import { gameHandle, type GameHandle } from './game-handle';

// The Testing API of the time of a level in the game use cases (issues #157, #46 and #495).
// A manual clock times each game.
export class LevelTimeTestingApi extends TestingApi<MoveResult<unknown, unknown, unknown>> {
  private readonly clock = new ManualClock();
  private game: GameHandle | undefined;
  private fields: string[][] = [];

  // A Fit level of one row of six cells and three dominoes.
  givenAFitLevelOfThreeDominoes(): this {
    this.game = gameHandle(threeDominoFitFactory(this.clock));
    return this;
  }

  givenAStartedFitLevelOfThreeDominoes(): this {
    return this.givenAFitLevelOfThreeDominoes().arrange(
      async () => void valueOf(await this.game!.start()),
    );
  }

  // A started Fit level whose first domino is placed 9 s after the start.
  givenAFitLevelWhoseFirstPieceIsPlaced(): this {
    return this.givenAStartedFitLevelOfThreeDominoes().arrange(async () => {
      this.clock.advance(9_000);
      valueOf(await this.game!.play(GameMoveMother.placeA()));
    });
  }

  // A won Fit level: the second domino 2 s after the first turn, and the last domino 3 s later.
  givenAWonFitLevelOfThreeDominoes(): this {
    return this.givenAFitLevelWhoseFirstPieceIsPlaced().arrange(async () => {
      this.clock.advance(2_000);
      valueOf(await this.game!.play(GameMoveMother.placeB()));
      this.clock.advance(3_000);
      valueOf(await this.game!.play(GameMoveMother.placeC()));
    });
  }

  givenTimeHasPassed(ms: number): this {
    return this.arrange(() => this.clock.advance(ms));
  }

  givenTheMoveIsPlayed(move: unknown): this {
    return this.arrange(async () => void valueOf(await this.game!.play(move)));
  }

  givenTheLastMoveIsUndone(): this {
    return this.arrange(async () => void valueOf(await this.game!.undo()));
  }

  givenASortLevel(): this {
    this.game = gameHandle(sortFactory(undefined, undefined, this.clock));
    return this;
  }

  givenAStartedLinesGame(): this {
    this.game = gameHandle(linesFactory());
    return this.arrange(async () => {
      const started = valueOf(await this.game!.start());
      this.fields.push(Object.keys(started));
    });
  }

  givenAStartedMergeGame(): this {
    this.game = gameHandle(mergeFactory());
    return this.arrange(async () => {
      const started = valueOf(await this.game!.start());
      this.fields.push(Object.keys(started));
    });
  }

  whenTheGameStarts(): Promise<this> {
    return this.act(() => this.game!.start());
  }

  whenTheMoveIsPlayed(move: unknown): Promise<this> {
    return this.act(() => this.game!.play(move));
  }

  whenTheFirstMoveIsRejected(): Promise<this> {
    return this.act(() =>
      this.game!.play(new PlaceFitPiece(PieceId.of('missing'), Turns.of(0), square(0, 0))),
    );
  }

  whenTheFirstValidMoveIsPlayed(): Promise<this> {
    return this.act(async () => {
      const answer = await this.game!.play(this.game!.firstMove());
      this.fields.push(Object.keys(valueOf(answer)));
      return answer;
    });
  }

  whenTheLastMoveIsUndone(): Promise<this> {
    return this.act(() => this.game!.undo());
  }

  // The player pauses the game through `PauseGame` (#295). A refused pause fails the test.
  async whenTheGameIsPaused(): Promise<this> {
    await this.arranged();
    valueOf(await this.game!.pause());
    return this;
  }

  // The player resumes the game through `ResumeGame` (#295). A refused resume fails the test.
  async whenTheGameIsResumed(): Promise<this> {
    await this.arranged();
    valueOf(await this.game!.resume());
    return this;
  }

  async whenTimePasses(ms: number): Promise<this> {
    await this.arranged();
    this.clock.advance(ms);
    return this;
  }

  thenEveryCallSucceeds(): this {
    expect(this.results().map((result) => result.ok)).not.toContain(false);
    return this;
  }

  thenTheSecondCallFailsWith(code: string): this {
    const second = this.results()[1];
    expect(second?.ok ? undefined : second?.error.code).toBe(code);
    return this;
  }

  // The elapsed time of every answer, in call order.
  thenTheElapsedTimesAre(...ms: number[]): this {
    expect(this.results().map((result) => valueOf(result).elapsedMs)).toEqual(
      ms.map((each) => ElapsedTime.ofMs(each)),
    );
    return this;
  }

  thenTheAnswerTook(ms: number): this {
    expect(this.value().elapsedMs).toEqual(ElapsedTime.ofMs(ms));
    return this;
  }

  thenTheTimeOfTheAnswerIsAnElapsedTime(): this {
    expect(this.value().elapsedMs).toBeInstanceOf(ElapsedTime);
    return this;
  }

  thenTheOutcomeIs(outcome: Outcome): this {
    expect(this.value().outcome).toBe(outcome);
    return this;
  }

  thenTheGameTimeIs(ms: number): this {
    expect(this.game!.engine().elapsedTime()).toEqual(ElapsedTime.ofMs(ms));
    return this;
  }

  // The result of the Fit game, built from the last answer and the running state.
  // The fields of a result are private (issue #240), so the test compares the result.
  thenTheResultOfTheFitGameIs(moves: number, ms: number): this {
    const last = this.value();
    const result = GameResult.of({
      gameId: GameIdMother.fit(),
      score: last.score,
      moves: this.game!.photo().moveCount()!,
      elapsedMs: last.elapsedMs,
    });
    expect(
      result.equals(
        GameResult.of({
          gameId: GameIdMother.fit(),
          score: last.score,
          moves: Moves.of(moves),
          elapsedMs: ElapsedTime.ofMs(ms),
        }),
      ),
    ).toBe(true);
    return this;
  }

  thenThePlacedPiecesAre(...pieces: string[]): this {
    const payload = this.value().payload as FitView<unknown>;
    expect(fitViewData(payload).placed.map((id) => delivered(id))).toEqual(pieces);
    return this;
  }

  thenTheGameCountsMoves(count: number): this {
    expect(this.game!.photo().moveCount()).toEqual(Moves.of(count));
    return this;
  }

  thenNoAnswerHasTheField(name: string): this {
    for (const fields of this.fields) {
      expect(fields).not.toContain(name);
    }
    expect(this.fields).toHaveLength(2);
    return this;
  }
}
