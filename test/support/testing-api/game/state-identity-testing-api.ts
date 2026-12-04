import { BoardId } from '../../../../src/domain/engine/board/board-id';
import type { BoardSnapshot, BoardState } from '../../../../src/domain/engine/board/board-state';
import { GameStateId } from '../../../../src/domain/engine/board/game-state-id';
import type { Cloneable } from '../../../../src/domain/engine/cloneable';
import type { IVariantFactory } from '../../../../src/domain/engine/factory/variant-factory';
import { MatchId } from '../../../../src/domain/engine/match-id';
import { gameUseCases, valueOf } from '../../application/game-use-cases';
import { seededDraw, seededRandom } from '../../engine/step-random';
import { firstMoveOf, firstValidMove } from '../../engine/variant-game';
import { fitFactory } from '../../variants/hexa-fit/fit-game';
import { linesFactory } from '../../variants/hexa-lines/lines-game';
import { mergeFactory, mergeStateOf } from '../../variants/hexa-merge/merge-game';
import { sortFactory } from '../../variants/hexa-sort/sort-game';
import { TestingApi } from '../testing-api';

// The use cases open the first game with the match id `match-1`.
const MATCH = MatchId.of('match-1');
const STATE = GameStateId.of(MATCH);
const BOARD = BoardId.of(MATCH);

// Another match, whose state and board hold the ids of that match.
const OTHER = MatchId.of('match-2');

// The identity of the running state: its match, its own id and the id of its board.
// The engine gives only a photo, and the photo holds the two ids and a copy of the board.
// The photo keeps its ids private (issue #245), so the test asks it whether it shows
// the state of the match `MATCH` or of the match `OTHER`.
function identityOf<TCell, TCoord>(
  photo: BoardSnapshot<TCell, TCoord>,
  reference: BoardState<TCell, TCoord>,
  other: BoardState<TCell, TCoord>,
) {
  return {
    ofTheMatch: photo.belongsTo(MATCH),
    ofAnotherMatch: photo.belongsTo(OTHER),
    sameState: photo.isPhotoOf(STATE),
    anotherState: photo.isPhotoOf(GameStateId.of(OTHER)),
    sameBoard: photo.boardCopy().equals(reference.snapshot().boardCopy()),
    anotherBoard: photo.boardCopy().equals(other.snapshot().boardCopy()),
  };
}

export type StateIdentity = ReturnType<typeof identityOf>;

// The two states that the identity of the running state is compared with.
function referencesOf<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
  TPiece,
>(factory: IVariantFactory<TCell, TCoord, TMove, TState, TPiece>) {
  return {
    reference: factory.createInitialState(MATCH, STATE, BOARD, seededDraw(1)),
    other: factory.createInitialState(
      OTHER,
      GameStateId.of(OTHER),
      BoardId.of(OTHER),
      seededDraw(1),
    ),
  };
}

// Starts a game, plays one valid move, and undoes it when the variant has undo.
// It returns the identity of the running state after each step.
async function playAndUndo<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
  TPiece,
>(factory: IVariantFactory<TCell, TCoord, TMove, TState, TPiece>) {
  const { games, startGame, applyMove, undoMove } = gameUseCases(factory);
  const { reference, other } = referencesOf(factory);
  const identity = () => identityOf(games.running().snapshot(), reference, other);
  valueOf(await startGame.execute({}));
  const started = identity();
  const move = firstMoveOf(factory);
  valueOf(await applyMove.execute({ move }));
  const moved = identity();
  const undone = factory.createHistory() === undefined ? undefined : await undoMove.execute({});
  return { started, moved, undone: undone === undefined ? undefined : identity() };
}

type Run = Awaited<ReturnType<typeof playAndUndo>>;

// The Testing API of the identity of the running state through the use cases (#236 and #495).
export class StateIdentityTestingApi extends TestingApi<unknown> {
  private runs: Record<string, Run> = {};
  private slides: (() => Promise<StateIdentity[]>) | undefined;
  private seen: StateIdentity[] = [];
  private startForeignState: (() => void) | undefined;
  private belongsToItsMatch: (() => boolean) | undefined;
  private occupied: (() => unknown) | undefined;
  private occupiedBefore: unknown;
  private thrown: unknown;

  givenAStartedMergeGame(seed: number): this {
    const factory = mergeFactory();
    const random = seededRandom(seed);
    const { games, startGame, applyMove } = gameUseCases(factory, undefined, undefined, random);
    const { reference, other } = referencesOf(factory);
    this.slides = async () => {
      const seen = [];
      for (let turn = 0; turn < 5; turn += 1) {
        const move = firstValidMove(
          factory.createRules(),
          mergeStateOf(games.running().snapshot(), MATCH),
        );
        valueOf(await applyMove.execute({ move }));
        seen.push(identityOf(games.running().snapshot(), reference, other));
      }
      return seen;
    };
    return this.arrange(async () => void valueOf(await startGame.execute({})));
  }

  givenAStartedLinesGame(): this {
    const factory = linesFactory();
    const { games, startGame } = gameUseCases(factory);
    this.startForeignState = () =>
      games.running().start(factory.createInitialState(OTHER, STATE, BOARD, seededDraw(1)));
    this.occupied = () => games.running().snapshot().boardCopy().occupiedCells();
    this.belongsToItsMatch = () => games.running().snapshot().belongsTo(MATCH);
    return this.arrange(async () => void valueOf(await startGame.execute({})));
  }

  async whenEachVariantStartsPlaysAndUndoes(): Promise<this> {
    await this.arranged();
    this.runs = {
      lines: await playAndUndo(linesFactory()),
      fit: await playAndUndo(fitFactory()),
      sort: await playAndUndo(sortFactory()),
      merge: await playAndUndo(mergeFactory()),
    };
    return this;
  }

  async whenFiveSlidesAreApplied(): Promise<this> {
    await this.arranged();
    this.seen = await this.slides!();
    return this;
  }

  // The engine takes the state itself, with no use case.
  async whenAStateOfAnotherMatchStartsTheEngine(): Promise<this> {
    await this.arranged();
    this.occupiedBefore = this.occupied!();
    try {
      this.startForeignState!();
    } catch (error) {
      this.thrown = error;
    }
    return this;
  }

  thenTheRunsShow(expected: Record<string, unknown>): this {
    expect(this.runs).toEqual(expected);
    return this;
  }

  thenEachSlideShows(...expected: StateIdentity[]): this {
    expect(this.seen).toEqual(expected);
    return this;
  }

  thenTheEngineThrows(error: Error): this {
    expect(() => {
      if (this.thrown !== undefined) throw this.thrown;
    }).toThrow(error);
    return this;
  }

  thenTheBoardIsKept(): this {
    expect(this.occupied!()).toEqual(this.occupiedBefore);
    return this;
  }

  thenTheGameKeepsItsMatch(): this {
    expect(this.belongsToItsMatch!()).toBe(true);
    return this;
  }
}
