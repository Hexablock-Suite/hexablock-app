import type { GameEvent } from '../../../../src/domain/engine/events/game-events';
import type { BoardState } from '../../../../src/domain/engine/board/board-state';
import type { Cloneable } from '../../../../src/domain/engine/cloneable';
import type { IVariantFactory } from '../../../../src/domain/engine/factory/variant-factory';
import type { MatchId } from '../../../../src/domain/engine/match-id';
import type { GameEngine } from '../../../../src/domain/engine/turn/game-engine';
import type { GameId } from '../../../../src/domain/shared/game-id';
import type { LineCount } from '../../../../src/domain/variants/hexa-lines/line-count';
import type { LinesState } from '../../../../src/domain/variants/hexa-lines/lines-state';
import type { MergeTile } from '../../../../src/domain/variants/hexa-merge/merge-tile';
import type { SortState } from '../../../../src/domain/variants/hexa-sort/sort-state';
import type { TileCount } from '../../../../src/domain/variants/hexa-sort/tile-count';
import { gameUseCases } from '../../application/game-use-cases';
import { dataOf } from '../../engine/game-ended';
import { squareTopology, type SquareCoord } from '../../engine/square-topology';
import { delivered } from '../../engine/value-receiver';
import { linesClearedDataOf } from '../../variants/hexa-lines/lines-cleared';
import { linesFactory, linesGame } from '../../variants/hexa-lines/lines-game';
import { type HexMergeState, mergeFactory, mergeGame } from '../../variants/hexa-merge/merge-game';
import { tileMergedDataOf } from '../../variants/hexa-merge/tile-merged';
import { sortFactory, sortGame } from '../../variants/hexa-sort/sort-game';
import { stackClearedDataOf } from '../../variants/hexa-sort/stack-cleared';
import { type AppliesMoves, MovesTestingApi } from './moves-testing-api';

// The data that each event must carry.
export interface ExpectedEvent {
  readonly gameId: GameId;
  readonly matchId: MatchId;
}

function keys(cells: readonly SquareCoord[]): string[] {
  return cells.map((c) => delivered(squareTopology.key(c))).sort();
}

// The events of one move of a running game of any variant (issue #495). The rules tests of
// the three games give no points.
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
    expected: ExpectedEvent & { lines: LineCount; cells: SquareCoord[] },
  ): this {
    const data = linesClearedDataOf<SquareCoord>(this.events()[1]);
    expect(data.gameId.equals(expected.gameId)).toBe(true);
    expect(data.matchId.equals(expected.matchId)).toBe(true);
    expect(data.lines.equals(expected.lines)).toBe(true);
    expect(keys(data.cells)).toEqual(keys(expected.cells));
    return this;
  }

  // The `TileMerged` event comes after the `TilesSlid` event of its slide (#293).
  thenTheTileMergedEventCarries(expected: ExpectedEvent & { tile: MergeTile }): this {
    const data = tileMergedDataOf<MergeTile>(this.events()[1]);
    expect(data.gameId.equals(expected.gameId)).toBe(true);
    expect(data.matchId.equals(expected.matchId)).toBe(true);
    expect(data.tile.equals(expected.tile)).toBe(true);
    return this;
  }

  // The `StackCleared` event comes after the `StackPlaced` event of its placement and the
  // `RunTransferred` event that filled the stack (#293).
  thenTheStackClearedEventCarries(
    expected: ExpectedEvent & { at: SquareCoord; height: TileCount },
  ): this {
    const data = stackClearedDataOf<SquareCoord>(this.events()[2]);
    expect(data.gameId.equals(expected.gameId)).toBe(true);
    expect(data.matchId.equals(expected.matchId)).toBe(true);
    expect(data.at).toEqual(expected.at);
    expect(data.height.equals(expected.height)).toBe(true);
    return this;
  }

  // The event at `index` is a `StackCleared` event of a stack of `height` tiles.
  thenAnEventClearsAStackOfHeight(index: number, height: TileCount): this {
    expect(stackClearedDataOf<SquareCoord>(this.events()[index]).height.equals(height)).toBe(true);
    return this;
  }

  // The event at `index` is a `GameEnded` event of the game `gameId`.
  thenAnEventEndsTheGame(index: number, gameId: GameId): this {
    expect(dataOf(this.events()[index]).gameId.equals(gameId)).toBe(true);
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
