import type { MoveResult } from '../../../../src/application/game/move-result';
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
import type { FakeCell } from '../../engine/fake-cell';
import {
  emptyState,
  fakeGameFactory,
  OnePointScoring,
  type FakeMove,
  type FakeState,
} from '../../engine/fake-game';
import type { GameEndedData } from '../../engine/game-ended';
import { CountingMatchIds, MATCH_ID } from '../../engine/match-id';
import { phaseShownBy } from '../../engine/phase-name';
import type { SquareCoord } from '../../engine/square-topology';
import { GameIdMother } from '../../mothers/game-id-mother';
import { GameMoveMother } from '../../mothers/game-move-mother';
import { fitFactory } from '../../variants/hexa-fit/fit-game';
import { linesFactory } from '../../variants/hexa-lines/lines-game';
import { mergeFactory } from '../../variants/hexa-merge/merge-game';
import { sortFactory } from '../../variants/hexa-sort/sort-game';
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

// The facts of a saved state as plain values. `cells` and `freeSpaces` are counts. Only a game
// that counts its moves has `moves`, and only a timed game has `elapsedMs`.
interface SavedFacts {
  readonly outcome: string;
  readonly score: number;
  readonly cells: number;
  readonly freeSpaces: number;
  readonly elapsedMs?: number;
  readonly moves?: number;
}

// A game of each variant, by its id.
const GAMES = {
  'hexa-lines': () => gameHandle(linesFactory()),
  'hexa-fit': () => gameHandle(fitFactory()),
  'hexa-sort': () => gameHandle(sortFactory()),
  'hexa-merge': () => gameHandle(mergeFactory()),
} satisfies Record<string, () => GameHandle>;

// What the running game holds before a call, so a test sees what the call changed.
interface Noted {
  readonly engine: ReturnType<GameHandle['engine']>;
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
  private savedByTheFakeEngine: (() => unknown[]) | undefined;
  private publisher = new RecordingPublisher();
  private readonly phases = new PhaseReadingPublisher();
  private noted: Noted | undefined;
  private started: Answered | undefined;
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

  givenAGameOf(variant: keyof typeof GAMES): this {
    return this.over(GAMES[variant]());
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
    return this.over(gameHandle(sortFactoryWithFailingSource()));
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
    return this.arrange(async () => {
      this.started = valueOf(await this.start!());
    });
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

  // The caller moves, drops and adds cells of the answer to the start.
  async whenTheCallerChangesTheCellsOfTheAnswer(): Promise<this> {
    await this.arranged();
    const started = this.started!;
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
    this.started!.freeSpaces.splice(0, 3);
    return this;
  }

  // The caller writes into the tray that the payload of the answer to the start delivers.
  // `Reflect.set()` does nothing on a frozen list and throws no error.
  async whenTheCallerEmptiesTheFirstTraySlotOfTheAnswer(): Promise<this> {
    await this.arranged();
    const { tray } = viewData(this.started!.payload) as { tray: unknown[] };
    Reflect.set(tray, 0, undefined);
    return this;
  }

  // A failure with any code.
  thenItFails(): this {
    expect(this.result().ok).toBe(false);
    return this;
  }

  thenNoGameRuns(): this {
    expect(this.game!.current()).toBeUndefined();
    return this;
  }

  // The same engine runs, with the cells, the score and the phase of before the last call.
  thenTheOldGameIsKept(): this {
    expect(this.game!.current()).toBe(this.noted!.engine);
    expect(this.game!.reading()).toEqual(this.noted!.reading);
    return this;
  }

  // The running game is not the game of before the last call.
  thenTheRunningGameIsAnotherMatch(): this {
    const first = this.noted!.engine;
    const second = this.game!.engine();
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

  // The answer shows the state of the running game, with the values of `facts` and no other field.
  // The events, the points, the failed deliveries and the undo flags have their own cases.
  thenTheAnswerShowsTheSavedState(facts: SavedFacts): this {
    const saved = this.game!.photo();
    const cells = saved.boardCopy().occupiedCells();
    const freeSpaces = saved.boardCopy().freeSpaces();
    const score = Score.of(facts.score);
    expect([cells.length, freeSpaces.length, saved.scoreSoFar()]).toEqual([
      facts.cells,
      facts.freeSpaces,
      score,
    ]);
    const {
      events: _events,
      points: _points,
      failedDeliveries: _failed,
      hasUndo: _hasUndo,
      canUndo: _canUndo,
      canRedo: _canRedo,
      ...state
    } = this.value();
    expect({ ...state, payload: viewData(state.payload) }).toEqual({
      cells,
      freeSpaces,
      score,
      outcome: Outcome.of(facts.outcome),
      payload: this.runningView(),
      ...(facts.elapsedMs === undefined ? {} : { elapsedMs: ElapsedTime.ofMs(facts.elapsedMs) }),
      ...(facts.moves === undefined ? {} : { moves: Moves.of(facts.moves) }),
    });
    return this;
  }

  // The whole answer. Its payload is the data that the view delivers.
  thenTheAnswerIs(expected: object): this {
    const answer = this.value();
    expect({ ...answer, payload: viewData(answer.payload) }).toEqual(expected);
    return this;
  }

  // The running game shows its phase through its answer to its first move.
  thenTheGameIsInThePhase(phase: string): this {
    expect(phaseShownBy(this.game!.engine(), this.game!.firstMove())).toBe(phase);
    return this;
  }

  // One `publish-failed` error for each of the `events` events of the turn. Each error has the
  // text `message`, and its cause is the error of the publisher.
  thenTheAnswerHoldsOnePublishFailurePerEvent(message: string, events: number): this {
    const failed = this.value().failedDeliveries?.map((error) => [
      error.code,
      error.message,
      error.cause,
    ]);
    expect(failed).toEqual(
      Array.from({ length: events }, () => ['publish-failed', message, new Error(message)]),
    );
    return this;
  }

  thenTheAnswerHasNoFailedDeliveriesField(): this {
    expect(this.value()).not.toHaveProperty('failedDeliveries');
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

  // The data that the view of the answer delivers.
  thenThePayloadIs(expected: object): this {
    expect(viewData(this.value().payload)).toEqual(expected);
    return this;
  }

  thenThePayloadIsTheViewOfTheRunningGame(): this {
    expect(viewData(this.value().payload)).toEqual(this.runningView());
    return this;
  }

  thenTheViewOfTheRunningGameIs(expected: object): this {
    expect(this.runningView()).toEqual(expected);
    return this;
  }

  // `hasUndo`, `canUndo` and `canRedo` of the last answer.
  thenTheUndoFlagsAre(flags: readonly [boolean, boolean, boolean]): this {
    const started = this.value();
    expect([started.hasUndo, started.canUndo, started.canRedo]).toEqual(flags);
    return this;
  }

  // The data that the view of the running game delivers.
  private runningView(): unknown {
    return viewData((this.game!.photo() as unknown as { view(): unknown }).view());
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
              engine: this.game.engine(),
              reading: this.game.reading(),
              photo: this.game.photo(),
              tray: this.tray?.(),
            };
      return call();
    });
  }
}
