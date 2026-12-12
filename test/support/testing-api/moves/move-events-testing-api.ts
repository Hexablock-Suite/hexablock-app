import type { GameEvent } from '../../../../src/domain/engine/events/game-events';
import type { BoardState } from '../../../../src/domain/engine/board/board-state';
import type { Cloneable } from '../../../../src/domain/engine/cloneable';
import type { IVariantFactory } from '../../../../src/domain/engine/factory/variant-factory';
import type { MatchId } from '../../../../src/domain/engine/match-id';
import type { GameEngine } from '../../../../src/domain/engine/turn/game-engine';
import { GameId } from '../../../../src/domain/shared/game-id';
import type { LinesState } from '../../../../src/domain/variants/hexa-lines/lines-state';
import type { MergeTile } from '../../../../src/domain/variants/hexa-merge/merge-tile';
import type { SortState } from '../../../../src/domain/variants/hexa-sort/sort-state';
import { TileCount } from '../../../../src/domain/variants/hexa-sort/tile-count';
import { gameUseCases } from '../../application/game-use-cases';
import { dataOf } from '../../engine/game-ended';
import { MATCH_ID } from '../../engine/match-id';
import { squareTopology, type SquareCoord } from '../../engine/square-topology';
import { delivered } from '../../engine/value-receiver';
import { linesClearedDataOf } from '../../variants/hexa-lines/lines-cleared';
import { linesFactory, linesGame } from '../../variants/hexa-lines/lines-game';
import {
  type HexMergeState,
  mergeFactory,
  mergeGame,
  valueOf as tileValueOf,
} from '../../variants/hexa-merge/merge-game';
import { tileMergedDataOf } from '../../variants/hexa-merge/tile-merged';
import { sortFactory, sortGame } from '../../variants/hexa-sort/sort-game';
import { stackClearedDataOf } from '../../variants/hexa-sort/stack-cleared';
import { type AppliesMoves, MovesTestingApi } from './moves-testing-api';

// The key of a cell, such as `'1,0'` for the column 1 of the row 0.
const keyOf = (cell: SquareCoord): string => delivered(squareTopology.key(cell));

// Each event names its game and the match `MATCH_ID`, the one match that the given methods open.
function expectItNamesTheGame(
  data: { readonly gameId: GameId; readonly matchId: MatchId },
  gameId: string,
): void {
  expect(data.gameId.equals(GameId.of(gameId))).toBe(true);
  expect(data.matchId.equals(MATCH_ID)).toBe(true);
}

// The events of one move of a running game of any variant (issue #495). The rules tests of
// the three games give no points. A case gives the expected data as numbers and texts: a cell is
// its key, such as `'1,0'` (#862).
export class MoveEventsTestingApi extends MovesTestingApi<unknown, unknown, unknown> {
  private moves: AppliesMoves<unknown, unknown, unknown> | undefined;
  private remembered: readonly GameEvent[] = [];

  protected applyMove(): AppliesMoves<unknown, unknown, unknown> {
    if (this.moves === undefined) throw new RangeError('No given method opened a game.');
    return this.moves;
  }

  givenALinesGame(initial: LinesState<SquareCoord>): this {
    return this.running(linesFactory(), linesGame(initial).engine);
  }

  givenAMergeGame(initial: HexMergeState): this {
    return this.running(mergeFactory(), mergeGame(initial).engine);
  }

  givenASortGame(initial: SortState<SquareCoord>): this {
    return this.running(sortFactory(), sortGame(initial));
  }

  givenTheEventsAreRemembered(): this {
    return this.arrange(() => {
      this.remembered = [...this.events()];
    });
  }

  // The remembered events are `count` events, and no event came after them.
  thenOnlyTheRememberedEventsExist(count: number): this {
    expect(this.remembered).toHaveLength(count);
    expect(this.events()).toEqual(this.remembered);
    return this;
  }

  // The `LinesCleared` event comes after the `PiecePlaced` event of its placement (#293).
  thenTheLinesClearedEventCarries(
    gameId: string,
    expected: { lines: number; cells: string[] },
  ): this {
    const data = linesClearedDataOf<SquareCoord>(this.events()[1]);
    expectItNamesTheGame(data, gameId);
    expect(delivered(data.lines)).toBe(expected.lines);
    expect(data.cells.map(keyOf).sort()).toEqual([...expected.cells].sort());
    return this;
  }

  // The `TileMerged` event comes after the `TilesSlid` event of its slide (#293).
  thenTheTileMergedEventCarries(gameId: string, expected: { tile: number }): this {
    const data = tileMergedDataOf<MergeTile>(this.events()[1]);
    expectItNamesTheGame(data, gameId);
    expect(tileValueOf(data.tile)).toBe(expected.tile);
    return this;
  }

  // The `StackCleared` event comes after the `StackPlaced` event of its placement and the
  // `RunTransferred` event that filled the stack (#293).
  thenTheStackClearedEventCarries(gameId: string, expected: { at: string; height: number }): this {
    const data = stackClearedDataOf<SquareCoord>(this.events()[2]);
    expectItNamesTheGame(data, gameId);
    expect(keyOf(data.at)).toBe(expected.at);
    expect(data.height).toEqual(TileCount.of(expected.height));
    return this;
  }

  // The event at `index` is a `StackCleared` event of a stack of `height` tiles.
  thenAnEventClearsAStackOfHeight(index: number, height: number): this {
    expect(stackClearedDataOf<SquareCoord>(this.events()[index]).height).toEqual(
      TileCount.of(height),
    );
    return this;
  }

  // The event at `index` is a `GameEnded` event of the game `gameId`.
  thenAnEventEndsTheGame(index: number, gameId: string): this {
    expect(dataOf(this.events()[index]).gameId.equals(GameId.of(gameId))).toBe(true);
    return this;
  }

  // `factory` is of the variant of `engine`. The running engine replaces any game of the factory.
  private running<
    TCell,
    TCoord,
    TMove,
    TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
    TPiece,
  >(
    factory: IVariantFactory<TCell, TCoord, TMove, TState, TPiece>,
    engine: GameEngine<TCell, TCoord, TMove, TState>,
  ): this {
    const { games, applyMove } = gameUseCases(factory, this.eventPublisher());
    games.replace(engine);
    this.moves = applyMove as unknown as AppliesMoves<unknown, unknown, unknown>;
    return this;
  }
}
