import type { MoveResult } from '../../../../src/application/game/move-result';
import type { Result } from '../../../../src/application/result';
import type { BoardState } from '../../../../src/domain/engine/board/board-state';
import type { Cloneable } from '../../../../src/domain/engine/cloneable';
import type { IVariantFactory } from '../../../../src/domain/engine/factory/variant-factory';
import { gameUseCases, valueOf } from '../../application/game-use-cases';
import { phaseShownBy } from '../../engine/phase-name';
import { seededRandom, seededDraw } from '../../engine/step-random';
import { firstMoveOf } from '../../engine/variant-game';
import { threeDominoFitFactory } from '../../variants/hexa-fit/fit-game';
import { viewData } from '../../variants/view-data';
import { TestingApi } from '../testing-api';

export type Played = MoveResult<unknown, unknown, unknown>;

type Answer = Promise<Result<Played>>;

// One game of a variant behind plain calls, so a Testing API names no variant type.
function historyGameOf<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
  TPiece,
>(
  factory: IVariantFactory<TCell, TCoord, TMove, TState, TPiece>,
  firstMoves: IVariantFactory<TCell, TCoord, TMove, TState, TPiece>,
  seed: number,
) {
  const uses = gameUseCases(factory, undefined, undefined, seededRandom(seed));
  return {
    startGame: (): Answer => uses.startGame.execute({}),
    applyMove: (move: unknown): Answer => uses.applyMove.execute({ move: move as TMove }),
    undoMove: (): Answer => uses.undoMove.execute({}),
    redoMove: (): Answer => uses.redoMove.execute({}),
    pauseGame: (): Promise<Result<void>> => uses.pauseGame.execute({}),
    resumeGame: (): Promise<Result<void>> => uses.resumeGame.execute({}),
    running: () => uses.games.running(),
    firstMove: (): unknown => firstMoveOf(firstMoves, seededDraw(seed)),
  };
}

type HistoryGame = ReturnType<typeof historyGameOf>;

// The base of the Testing APIs of the history of a game: `UndoMove` and `RedoMove` (issue #495),
// and of its pause: `PauseGame` and `ResumeGame` (#295).
// A move of the Given part fails the test when the use case refuses it.
export abstract class HistoryTestingApi extends TestingApi<Played> {
  private game: HistoryGame | undefined;
  private start: Played | undefined;
  private readonly applied: Played[] = [];
  private readonly remembered = new Map<string, unknown>();

  // A game of one row of six cells and three dominoes.
  givenAThreeDominoFitGame(): this {
    return this.open(threeDominoFitFactory());
  }

  givenTheGameIsStarted(): this {
    return this.arrange(async () => {
      this.start = valueOf(await this.opened().startGame());
    });
  }

  givenAPlayedMove(move: unknown): this {
    return this.arrange(() => this.play(move));
  }

  givenTheFirstValidMoveIsPlayed(): this {
    return this.arrange(() => this.play(this.opened().firstMove()));
  }

  givenAnUndoneMove(): this {
    return this.arrange(async () => {
      valueOf(await this.opened().undoMove());
    });
  }

  givenARedoneMove(): this {
    return this.arrange(async () => {
      valueOf(await this.opened().redoMove());
    });
  }

  // The player pauses the game through `PauseGame` (#295). A refused pause fails the test.
  givenTheGameIsPaused(): this {
    return this.arrange(async () => valueOf(await this.opened().pauseGame()));
  }

  // Keeps the facts of the running game under `name`.
  givenTheGameIsRemembered(name = 'before'): this {
    return this.arrange(() => {
      this.remembered.set(name, this.facts());
    });
  }

  thenTheGameIsAsRemembered(name = 'before'): this {
    expect(this.remembered.has(name)).toBe(true);
    expect(this.facts()).toEqual(this.remembered.get(name));
    return this;
  }

  // The answer is the answer of the move `number` of the Given part, counted from 1, with the
  // history flags `flags`. An undo and a redo play no turn, so their answer carries no events (#189)
  // and no points (#294).
  thenTheAnswerIsThatOfTheMove(number: number, flags: Pick<Played, 'canUndo' | 'canRedo'>): this {
    const { events: _events, points: _points, ...move } = this.applied[number - 1];
    expect(this.value()).toEqual({ ...move, ...flags });
    return this;
  }

  protected open<
    TCell,
    TCoord,
    TMove,
    TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
    TPiece,
  >(
    factory: IVariantFactory<TCell, TCoord, TMove, TState, TPiece>,
    firstMoves: IVariantFactory<TCell, TCoord, TMove, TState, TPiece> = factory,
    seed = 1,
  ): this {
    this.game = historyGameOf(factory, firstMoves, seed) as unknown as HistoryGame;
    return this;
  }

  protected opened(): HistoryGame {
    if (this.game === undefined) throw new RangeError('No given method opened a game.');
    return this.game;
  }

  protected async play(move: unknown): Promise<void> {
    this.applied.push(valueOf(await this.opened().applyMove(move)));
  }

  // The answer of the start of the Given part.
  protected startAnswer(): Played {
    if (this.start === undefined) throw new RangeError('No game started.');
    return this.start;
  }

  // The answers of the moves of the Given part, in play order.
  protected appliedAnswers(): readonly Played[] {
    return this.applied;
  }

  // The running game in plain facts, so a failed call can prove that it changed nothing.
  // The first move of the game is the probe that shows the phase, and it changes nothing.
  protected facts() {
    const engine = this.opened().running();
    const state = engine.snapshot();
    return {
      cells: state.boardCopy().occupiedCells(),
      score: state.scoreSoFar(),
      phase: phaseShownBy(engine, this.opened().firstMove() as never),
      view: viewData(state.view()),
    };
  }
}
