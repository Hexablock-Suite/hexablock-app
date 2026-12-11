import type { MoveResult } from '../../../../src/application/game/move-result';
import { UseCaseError } from '../../../../src/application/result';
import type { Result } from '../../../../src/application/result';
import type { BoardSnapshot } from '../../../../src/domain/engine/board/board-state';
import { GameFactory } from '../../../../src/domain/engine/factory/game-factory';
import { Outcome } from '../../../../src/domain/engine/events/outcome';
import type { MatchId } from '../../../../src/domain/engine/match-id';
import { GameEngine } from '../../../../src/domain/engine/turn/game-engine';
import { ElapsedTime } from '../../../../src/domain/shared/elapsed-time';
import { GameId } from '../../../../src/domain/shared/game-id';
import { Moves } from '../../../../src/domain/shared/moves';
import { Score } from '../../../../src/domain/shared/score';
import {
  factoriesOf,
  MemoryGameRepository,
  startGameOver,
  valueOf,
} from '../../application/game-use-cases';
import { RecordingPublisher } from '../../application/recording-publisher';
import { brokenStart, sortFactoryWithFailingSource } from '../../doubles/game-factory-doubles';
import {
  failingMatchIds,
  fixedMatchIds,
  RedoingHistory,
  ResolveThrowingRules,
} from '../../doubles/game-fake-parts';
import { PhaseReadingPublisher } from '../../doubles/game-phase-reading-publisher';
import { ThrowingGameRepository } from '../../doubles/game-repository-double';
import { ThrowingPublisher } from '../../doubles/throwing-publisher';
import { BOARD_ID, STATE_ID } from '../../engine/entity-ids';
import type { FakeCell } from '../../engine/fake-cell';
import {
  emptyState,
  fakeGameFactory,
  OnePointScoring,
  type FakeMove,
  type FakeState,
} from '../../engine/fake-game';
import type { GameEndedData } from '../../engine/game-ended';
import { seededDraw } from '../../engine/step-random';
import { CountingMatchIds, MATCH_ID } from '../../engine/match-id';
import { phaseShownBy } from '../../engine/phase-name';
import type { SquareCoord } from '../../engine/square-topology';
import { GameIdMother } from '../../mothers/game-id-mother';
import { GameMoveMother } from '../../mothers/game-move-mother';
import { fitFactory } from '../../variants/hexa-fit/fit-game';
import { linesFactory } from '../../variants/hexa-lines/lines-game';
import { mergeFactory } from '../../variants/hexa-merge/merge-game';
import { viewData } from '../../variants/view-data';
import { TestingApi } from '../testing-api';
import { applyMoveOver } from '../wiring/play-wiring';
import { gameHandle, type Answer, type GameHandle } from './game-handle';

type Answered = MoveResult<unknown, unknown, unknown>;

// The data of one `GameEnded` event as plain values, apart from the id of the match.
interface EndedData {
  readonly gameId: string;
  readonly matchId: MatchId;
  readonly outcome: string;
  readonly finalScore: number;
}

// The outcome, the undo flags, the time and the moves of a saved turn, as plain values.
interface TurnFlags {
  readonly outcome: string;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly hasUndo: boolean;
  readonly elapsedMs: number;
  readonly moves: number;
}

// What the running game holds before a call, so a test sees what the call changed.
interface Noted {
  readonly engine: unknown;
  readonly reading: unknown[];
  readonly photo: BoardSnapshot<unknown, unknown>;
  readonly tray: unknown;
}

// The Testing API of `StartGame` and `ApplyMove` over one game (issues #100 and #495).
export class GameSessionTestingApi extends TestingApi<Answered> {
  private game: GameHandle | undefined;
  private start: (() => Promise<Answer>) | undefined;
  private play: ((move: unknown) => Promise<Answer>) | undefined;
  private brokenFactoryStart: (() => Promise<Answer>) | undefined;
  private failingIdStart: (() => Promise<Answer>) | undefined;
  private tray: (() => unknown) | undefined;
  private firstState: (() => unknown) | undefined;
  private savedByTheFakeEngine: (() => unknown[]) | undefined;
  private publisher = new RecordingPublisher();
  private readonly phases = new PhaseReadingPublisher();
  private readonly engines: ReturnType<GameHandle['engine']>[] = [];
  private noted: Noted | undefined;
  private cellsBefore: unknown;
  private freeSpacesBefore: unknown;

  givenALinesGame(): this {
    const factory = linesFactory();
    const handle = gameHandle(factory);
    const games = handle.repository;
    this.tray = () => games.running().snapshot().trayPieces();
    this.brokenFactoryStart = () =>
      startGameOver(
        factoriesOf(
          new GameFactory(
            GameIdMother.lines(),
            brokenStart(linesFactory()),
            new CountingMatchIds(),
          ),
        ),
        games,
        GameIdMother.lines(),
      ).execute({});
    this.failingIdStart = () =>
      startGameOver(
        factoriesOf(new GameFactory(GameIdMother.lines(), linesFactory(), failingMatchIds)),
        games,
        GameIdMother.lines(),
      ).execute({});
    return this.over(handle);
  }

  givenAFitGame(): this {
    return this.over(gameHandle(fitFactory()));
  }

  givenAMergeGame(): this {
    return this.over(gameHandle(mergeFactory()));
  }

  // A game that the use cases cannot name, on a square board of four cells.
  givenAFakeGame(): this {
    return this.over(gameHandle(fakeGameFactory()));
  }

  givenAFakeGameWhoseHistoryCanRedo(): this {
    return this.over(
      gameHandle({ ...fakeGameFactory(), createHistory: () => new RedoingHistory() }),
    );
  }

  givenAFitGameWhoseFactoryThrows(): this {
    return this.over(gameHandle(brokenStart(fitFactory())));
  }

  givenASortGameWhoseSourceThrows(): this {
    const factory = sortFactoryWithFailingSource();
    this.firstState = () => factory.createInitialState(MATCH_ID, STATE_ID, BOARD_ID, seededDraw(1));
    return this.over(gameHandle(factory));
  }

  // The publisher notes the phase of the running game, and the match id is fixed.
  givenAFitGameWhosePublisherReadsThePhase(): this {
    const handle = gameHandle(fitFactory(), this.phases, fixedMatchIds);
    this.phases.watch(handle.repository, handle.firstMove());
    return this.over(handle);
  }

  givenAFitGameWhoseEventPublisherFails(): this {
    return this.over(gameHandle(fitFactory(), new ThrowingPublisher()));
  }

  givenARepositoryThatCannotRead(): this {
    const applyMove = applyMoveOver(
      new ThrowingGameRepository('current'),
      new RecordingPublisher(),
    );
    this.play = (move) => applyMove.execute({ move: move as never });
    return this;
  }

  givenARepositoryThatCannotWrite(): this {
    const startGame = startGameOver(
      factoriesOf(new GameFactory(GameIdMother.lines(), linesFactory(), new CountingMatchIds())),
      new ThrowingGameRepository('replace'),
      GameIdMother.lines(),
    );
    this.start = () => startGame.execute({});
    return this;
  }

  givenAStartedFakeGameWhoseRulesThrowBeforeTheTurnIsSaved(): this {
    const games = new MemoryGameRepository<FakeCell, SquareCoord, FakeMove, FakeState>();
    this.publisher = new RecordingPublisher();
    const engine = new GameEngine(
      MATCH_ID,
      GameId.of('fake-game'),
      new ResolveThrowingRules(),
      new OnePointScoring(),
    );
    engine.start(emptyState());
    games.replace(engine);
    const applyMove = applyMoveOver(games, this.publisher);
    this.play = (move) => applyMove.execute({ move: move as FakeMove });
    this.savedByTheFakeEngine = () => [
      engine.snapshot().boardCopy().occupiedCells(),
      [engine.snapshot().scoreSoFar(), phaseShownBy(engine, GameMoveMother.fake())],
    ];
    return this;
  }

  givenTheGameIsStarted(): this {
    return this.arrange(async () => void valueOf(await this.start!()));
  }

  givenTheFirstValidMoveIsPlayed(): this {
    return this.arrange(async () => void valueOf(await this.play!(this.game!.firstMove())));
  }

  whenTheGameStarts(): Promise<this> {
    return this.noting(() => this.start!());
  }

  whenTheMoveIsPlayed(move: unknown): Promise<this> {
    return this.noting(() => this.play!(move));
  }

  whenTheFirstValidMoveIsPlayed(): Promise<this> {
    return this.noting(() => this.play!(this.game!.firstMove()));
  }

  // Another `StartGame` over the same games, whose factory throws on the first state.
  whenAStartWithABrokenFactoryRuns(): Promise<this> {
    return this.noting(() => this.brokenFactoryStart!());
  }

  // Another `StartGame` over the same games, whose id generator throws.
  whenAStartWithAFailingIdGeneratorRuns(): Promise<this> {
    return this.noting(() => this.failingIdStart!());
  }

  // The caller moves, drops and adds cells of the last answer.
  async whenTheCallerChangesTheCellsOfTheAnswer(): Promise<this> {
    await this.arranged();
    const started = this.value();
    const before = this.game!.photo().boardCopy().occupiedCells();
    this.cellsBefore = before;
    started.cells[0]![0] = started.cells[1]![0];
    started.cells.pop();
    started.cells.push(...before);
    return this;
  }

  async whenTheCallerChangesTheFreeSpacesOfTheAnswer(): Promise<this> {
    await this.arranged();
    this.freeSpacesBefore = this.game!.photo().boardCopy().freeSpaces();
    this.value().freeSpaces.splice(0, 3);
    return this;
  }

  thenEveryCallSucceeds(): this {
    expect(this.results().map((result) => result.ok)).not.toContain(false);
    return this;
  }

  thenNoGameRuns(): this {
    expect(this.game!.current()).toBeUndefined();
    return this;
  }

  thenTheFactoryThrowsOnItsFirstState(error: Error): this {
    expect(() => this.firstState!()).toThrow(error);
    return this;
  }

  // The same engine runs, with the cells, the score and the phase of before the last call.
  thenTheOldGameIsKept(): this {
    expect(this.game!.current()).toBe(this.noted!.engine);
    expect(this.game!.reading()).toEqual(this.noted!.reading);
    return this;
  }

  // The engines of the first two calls.
  thenTheTwoStartsOpenDifferentMatches(): this {
    const first = this.engines[0]!;
    const second = this.engines[1]!;
    expect([first.equals(second), second.equals(first)]).toEqual([false, false]);
    expect([first.equals(first), second.equals(second)]).toEqual([true, true]);
    return this;
  }

  // `outcome` is the text of the outcome, such as `'victory'`.
  thenTheOutcomeIs(outcome: string): this {
    expect(this.value().outcome).toBe(Outcome.of(outcome));
    return this;
  }

  // The data of each `GameEnded` event, with the name of the phase of the game when it arrived.
  // The game, the outcome and the final score are plain values, such as `'hexa-fit'`, `'victory'`
  // and `0`.
  thenThePublisherReceived(...expected: [EndedData, string][]): this {
    expect(this.phases.received).toEqual(
      expected.map(([ended, phase]): [GameEndedData, string] => [
        {
          gameId: GameId.of(ended.gameId),
          matchId: ended.matchId,
          outcome: Outcome.of(ended.outcome),
          finalScore: Score.of(ended.finalScore),
        },
        phase,
      ]),
    );
    return this;
  }

  thenTheRunningGameHoldsNoEvent(): this {
    expect(this.game!.engine().takeEvents()).toEqual([]);
    return this;
  }

  thenTheFailureMessageMatches(pattern: RegExp): this {
    expect(this.error().message).toMatch(pattern);
    return this;
  }

  // The cells, the score and the tray of before the last call, in the playing phase.
  thenTheRunningLinesBoardIsUnchanged(): this {
    const after = this.game!.photo();
    expect([after.boardCopy().occupiedCells(), after.scoreSoFar(), this.tray!()]).toEqual([
      this.noted!.photo.boardCopy().occupiedCells(),
      this.noted!.photo.scoreSoFar(),
      this.noted!.tray,
    ]);
    expect(phaseShownBy(this.game!.engine(), this.game!.firstMove())).toBe('playing');
    return this;
  }

  // The answer shows the saved winning turn of the Fit game, with the fields of `extra`,
  // and no other field than `failedDeliveries`.
  thenTheAnswerShowsTheSavedTurn(flags: TurnFlags): this {
    const extra = {
      ...flags,
      outcome: Outcome.of(flags.outcome),
      elapsedMs: ElapsedTime.ofMs(flags.elapsedMs),
      moves: Moves.of(flags.moves),
    };
    const saved = this.game!.photo();
    // The events and the points of the turn have their own cases (#189, #294).
    const { failedDeliveries: _failed, events: _events, points: _points, ...turn } = this.value();
    expect({ ...turn, payload: viewData(turn.payload) }).toEqual({
      cells: saved.boardCopy().occupiedCells(),
      freeSpaces: saved.boardCopy().freeSpaces(),
      score: saved.scoreSoFar(),
      payload: viewData((saved as unknown as { view(): unknown }).view()),
      ...extra,
    });
    expect(saved.boardCopy().occupiedCells()).not.toEqual([]);
    return this;
  }

  // The running game shows its phase through its answer to its first move.
  thenTheGameIsInThePhase(phase: string): this {
    expect(phaseShownBy(this.game!.engine(), this.game!.firstMove())).toBe(phase);
    return this;
  }

  // One frozen list with one `publish-failed` error for each of the `events` events of the turn.
  // Each error has the text and the cause.
  thenTheAnswerHoldsOnePublishFailurePerEvent(message: string, events: number): this {
    const { failedDeliveries } = this.value();
    expect(failedDeliveries).toHaveLength(events);
    for (const failed of failedDeliveries ?? []) {
      expect(failed).toBeInstanceOf(UseCaseError);
      expect([failed.code, failed.message]).toEqual(['publish-failed', message]);
      expect(failed.cause).toEqual(new Error(message));
    }
    expect(Object.isFrozen(failedDeliveries)).toBe(true);
    return this;
  }

  thenTheAnswerHasTheFields(...names: string[]): this {
    expect(Object.keys(this.value()).sort()).toEqual(names);
    return this;
  }

  // No cell, no point and the playing phase in the fake game.
  thenTheFakeGameSavedNothing(): this {
    const [cells, scoreAndPhase] = this.savedByTheFakeEngine!();
    expect(cells).toEqual([]);
    expect(scoreAndPhase).toEqual([Score.of(0), 'playing']);
    return this;
  }

  thenNothingIsPublished(): this {
    expect(this.publisher.events).toEqual([]);
    return this;
  }

  thenTheRunningCellsAreAsBeforeTheChange(): this {
    expect(this.game!.photo().boardCopy().occupiedCells()).toEqual(this.cellsBefore);
    return this;
  }

  thenTheRunningFreeSpacesAreAsBeforeTheChange(): this {
    expect(this.game!.photo().boardCopy().freeSpaces()).toEqual(this.freeSpacesBefore);
    return this;
  }

  thenThePayloadsAre(...payloads: unknown[]): this {
    expect(this.results().map((result) => valueOf(result).payload)).toEqual(payloads);
    return this;
  }

  thenTheLastPayloadIsTheViewOfTheRunningGame(): this {
    expect(this.value().payload).toEqual(
      (this.game!.photo() as unknown as { view(): unknown }).view(),
    );
    return this;
  }

  // `hasUndo`, `canUndo` and `canRedo` of the last answer.
  thenTheUndoFlagsAre(flags: [boolean, boolean, boolean]): this {
    const started = this.value();
    expect([started.hasUndo, started.canUndo, started.canRedo]).toEqual(flags);
    return this;
  }

  private over(handle: GameHandle): this {
    this.game = handle;
    this.start = () => handle.start();
    this.play = (move) => handle.play(move);
    return this;
  }

  // Runs one call, and notes the running game before it and the engine after it.
  private noting(call: () => Promise<Result<Answered>>): Promise<this> {
    return this.act(async () => {
      this.noted =
        this.game?.current() === undefined
          ? undefined
          : {
              engine: this.game.current(),
              reading: this.game.reading(),
              photo: this.game.photo(),
              tray: this.tray?.(),
            };
      const answer = await call();
      if (this.game?.current() !== undefined) this.engines.push(this.game.engine());
      return answer;
    });
  }
}
