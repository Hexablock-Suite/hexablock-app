import type { BoardState } from '../../../src/domain/engine/board/board-state';
import type { Cloneable } from '../../../src/domain/engine/cloneable';
import type { IVariantFactory } from '../../../src/domain/engine/factory/variant-factory';
import {
  FixedListPieceSource,
  type IPieceSource,
} from '../../../src/domain/engine/random/piece-source';
import type { ColorStack } from '../../../src/domain/variants/hexa-sort/color-stack';
import { GoalCount } from '../../../src/domain/variants/hexa-sort/goal-count';
import type { PlaceStack } from '../../../src/domain/variants/hexa-sort/place-stack';
import { SortState } from '../../../src/domain/variants/hexa-sort/sort-state';
import type { SquareCoord } from '../engine/square-topology';
import { sortFactory, stack } from '../variants/hexa-sort/sort-game';

// A factory whose first state throws, as a broken level would.
export function brokenStart<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
  TPiece,
>(
  factory: IVariantFactory<TCell, TCoord, TMove, TState, TPiece>,
): IVariantFactory<TCell, TCoord, TMove, TState, TPiece> {
  return {
    isFor: (gameId) => factory.isFor(gameId),
    createRules: () => factory.createRules(),
    createTimer: (matchId) => factory.createTimer(matchId),
    createScoring: () => factory.createScoring(),
    createPieceSource: (draw) => factory.createPieceSource(draw),
    createBoard: (boardId) => factory.createBoard(boardId),
    createInitialState: () => {
      throw new RangeError('The level is broken.');
    },
    createHistory: () => factory.createHistory(),
    createProgressModel: () => factory.createProgressModel(),
  };
}

// A Sort factory whose first state gets a source that throws in `nextPiece()` and `afterDraw()`.
// A `SortLevel` holds only data, and the source that `SortFactory` builds from it never throws
// on the first draw. So this double gives `SortState.start()` a broken source itself.
export function sortFactoryWithFailingSource(): IVariantFactory<
  ColorStack,
  SquareCoord,
  PlaceStack<SquareCoord>,
  SortState<SquareCoord>,
  ColorStack
> {
  const factory = sortFactory();
  const pieces = new FixedListPieceSource([stack('red')]);
  const source: IPieceSource<ColorStack> = {
    hasNext: () => pieces.hasNext(),
    nextPiece: () => {
      throw new RangeError('The level source cannot be read.');
    },
    afterDraw: () => {
      throw new RangeError('The level source cannot be read.');
    },
    [Symbol.iterator]: () => pieces[Symbol.iterator](),
  };
  return {
    isFor: (gameId) => factory.isFor(gameId),
    createRules: () => factory.createRules(),
    createTimer: (matchId) => factory.createTimer(matchId),
    createScoring: () => factory.createScoring(),
    createPieceSource: () => source,
    createBoard: (boardId) => factory.createBoard(boardId),
    createInitialState: (matchId, stateId, boardId) =>
      SortState.start({
        stateId,
        matchId,
        board: factory.createBoard(boardId),
        source,
        goalsNeeded: GoalCount.of(1),
      }),
    createHistory: () => factory.createHistory(),
    createProgressModel: () => factory.createProgressModel(),
  };
}
