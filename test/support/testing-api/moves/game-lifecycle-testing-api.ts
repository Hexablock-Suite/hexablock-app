import type { Result } from '../../../../src/application/result';
import type { BoardState } from '../../../../src/domain/engine/board/board-state';
import type { Cloneable } from '../../../../src/domain/engine/cloneable';
import { GameEnded } from '../../../../src/domain/engine/events/game-events';
import { Outcome } from '../../../../src/domain/engine/events/outcome';
import type { IVariantFactory } from '../../../../src/domain/engine/factory/variant-factory';
import { HexAxis, type HexCoord } from '../../../../src/domain/engine/geometry/hex-topology';
import { GameEngine } from '../../../../src/domain/engine/turn/game-engine';
import type { IScoringPolicy } from '../../../../src/domain/engine/turn/scoring-policy';
import { GameId } from '../../../../src/domain/shared/game-id';
import { MergeScoring } from '../../../../src/domain/variants/hexa-merge/merge-scoring';
import type { Slide } from '../../../../src/domain/variants/hexa-merge/slide';
import { errorOf, gameUseCases, valueOf } from '../../application/game-use-cases';
import { ScoringThatThrowsOnce } from '../../doubles/scoring-that-throws-once';
import { dataOf } from '../../engine/game-ended';
import { MATCH_ID } from '../../engine/match-id';
import { type PhaseShowingGame, phaseShownBy } from '../../engine/phase-name';
import { firstMoveOf } from '../../engine/variant-game';
import { MergeMoveMother } from '../../mothers/move-merge-mother';
import { fitFactory } from '../../variants/hexa-fit/fit-game';
import { type HexMergeState, mergeFactory } from '../../variants/hexa-merge/merge-game';
import { sortFactory } from '../../variants/hexa-sort/sort-game';
import { viewData } from '../../variants/view-data';
import { tilesOf } from './merge-tiles';
import { type AppliesMoves, type Moved, MovesTestingApi } from './moves-testing-api';

// What a test reads of the running game: its cells, its score, the data of its view (the tray
// of Fit and Sort), the name of its phase and the count of the published events.
type Reading = readonly [unknown, unknown, unknown, string, number];

// The start, the turn, the events and the end of a game, through `StartGame`, `ApplyMove` and
// `UndoMove` over the real engine (issue #566). The rules of the game lifecycle (GEN-04 to
// GEN-10) hold for every variant, so one Testing API opens a game of Fit, Sort or Merge.
export class GameLifecycleTestingApi extends MovesTestingApi<unknown, unknown, unknown> {
  private moves: AppliesMoves<unknown, unknown, unknown> | undefined;
  private undo: (() => Promise<Result<Moved<unknown, unknown>>>) | undefined;
  private reading: (() => Reading) | undefined;
  private before: Reading | undefined;
  private readonly givenFailures: Result<unknown>[] = [];
  private tilesWithNoFailure: string[] | undefined;

  protected applyMove(): AppliesMoves<unknown, unknown, unknown> {
    if (this.moves === undefined) throw new RangeError('No given method opened a game.');
    return this.moves;
  }

  // A started Fit game of a level of two cells and one domino.
  givenAStartedFitGame(): this {
    return this.startedGameOf(fitFactory());
  }

  // A started Sort game on a square board of 2 × 2 cells.
  givenAStartedSortGame(): this {
    return this.startedGameOf(sortFactory());
  }

  // A running Merge game on the board `initial`, with `MergeScoring` and the undo of one slide.
  givenAMergeBoard(initial: HexMergeState): this {
    return this.mergeGameOn(initial, new MergeScoring<HexCoord, HexAxis>());
  }

  // A running Merge game on the board `initial` whose scoring throws on the first turn only.
  givenAMergeBoardWhoseFirstScoringThrows(initial: HexMergeState): this {
    return this.mergeGameOn(
      initial,
      new ScoringThatThrowsOnce<HexMergeState>(new MergeScoring<HexCoord, HexAxis>()),
    );
  }

  // A move of the Given part whose turn fails. The answer is kept for `thenTheGivenTurnFailedWith`.
  givenATurnThatThrows(move: unknown): this {
    return this.arrange(async () => {
      this.givenFailures.push(await this.applyMove().execute({ move }));
    });
  }

  // Another game on the board `initial`, whose scoring never throws, plays `slide`.
  // Its tiles are kept for `thenTheTilesAreThoseOfTheGameWithNoFailure`.
  givenTheSlidePlayedOnAGameWithNoFailure(initial: HexMergeState, slide: Slide<HexAxis>): this {
    return this.arrange(async () => {
      const other = new GameLifecycleTestingApi().givenAMergeBoard(initial);
      this.tilesWithNoFailure = tilesOf(valueOf(await other.applyMove().execute({ move: slide })));
    });
  }

  override whenAMoveIsPlayed(move: unknown): Promise<this> {
    return this.noting(() => this.applyMove().execute({ move }));
  }

  whenTheLastMoveIsUndone(): Promise<this> {
    const undo = this.undo;
    if (undo === undefined) throw new RangeError('No given method opened a game with an undo.');
    return this.noting(undo);
  }

  // The cells, the score, the view, the phase and the published events are those of the game
  // before the last `when...` call.
  thenTheGameIsAsBeforeTheCall(): this {
    expect(this.read()).toEqual(this.before);
    return this;
  }

  thenThePhaseIs(phase: string): this {
    expect(this.read()[3]).toBe(phase);
    return this;
  }

  thenTheGivenTurnFailedWith(code: string): this {
    expect(this.givenFailures.map((result) => errorOf(result).code)).toEqual([code]);
    return this;
  }

  thenTheTilesAreThoseOfTheGameWithNoFailure(): this {
    expect(tilesOf(this.value())).toEqual(this.tilesWithNoFailure);
    return this;
  }

  // The last published event is a `GameEnded` event with `outcome`.
  thenTheLastEventSaysTheGameEnded(outcome: string): this {
    const last = this.events().at(-1);
    expect(last).toBeInstanceOf(GameEnded);
    expect(dataOf(last!).outcome).toBe(Outcome.of(outcome));
    return this;
  }

  private startedGameOf<
    TCell,
    TCoord,
    TMove,
    TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
    TPiece,
  >(factory: IVariantFactory<TCell, TCoord, TMove, TState, TPiece>): this {
    const { games, startGame, applyMove } = gameUseCases(factory, this.eventPublisher());
    const probe = firstMoveOf(factory);
    this.moves = applyMove as unknown as AppliesMoves<unknown, unknown, unknown>;
    this.reading = () => this.readingOf(games.running(), probe);
    return this.arrange(async () => {
      valueOf(await startGame.execute({}));
    });
  }

  private mergeGameOn(initial: HexMergeState, scoring: IScoringPolicy<HexMergeState>): this {
    const factory = mergeFactory();
    const { games, applyMove, undoMove } = gameUseCases(factory, this.eventPublisher());
    const game = new GameEngine(
      MATCH_ID,
      GameId.of('hexa-merge'),
      factory.createRules(),
      scoring,
      factory.createHistory(),
    );
    game.start(initial);
    games.replace(game);
    // A slide that the rules accept on `initial`, so `phaseShownBy()` reads the phase of a game
    // in play with `accepts()` alone. A board with no such slide gives the slide forward on q.
    const [accepted] = factory.createRules().validMoves(initial.clone());
    const probe = accepted ?? MergeMoveMother.forward(HexAxis.q);
    this.moves = applyMove as unknown as AppliesMoves<unknown, unknown, unknown>;
    this.undo = () => undoMove.execute({});
    this.reading = () => this.readingOf(games.running(), probe);
    return this;
  }

  // The probe shows the phase and changes nothing (`phaseShownBy()`).
  private readingOf<TMove>(
    engine: PhaseShowingGame<TMove> & { snapshot(): unknown },
    probe: NoInfer<TMove>,
  ): Reading {
    const photo = engine.snapshot() as unknown as {
      boardCopy(): { occupiedCells(): unknown };
      scoreSoFar(): unknown;
      view(): unknown;
    };
    return [
      photo.boardCopy().occupiedCells(),
      photo.scoreSoFar(),
      viewData(photo.view()),
      phaseShownBy(engine, probe),
      this.events().length,
    ];
  }

  private read(): Reading {
    if (this.reading === undefined) throw new RangeError('No given method opened a game.');
    return this.reading();
  }

  // Runs one call, and reads the running game after the Given part and before the call.
  private noting(call: () => Promise<Result<Moved<unknown, unknown>>>): Promise<this> {
    return this.act(async () => {
      this.before = this.read();
      return call();
    });
  }
}
