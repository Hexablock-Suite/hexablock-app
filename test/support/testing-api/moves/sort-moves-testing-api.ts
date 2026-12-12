import type { MoveResult } from '../../../../src/application/game/move-result';
import type { Result } from '../../../../src/application/result';
import { Moves } from '../../../../src/domain/shared/moves';
import { ClearedStacks } from '../../../../src/domain/variants/hexa-sort/cleared-stacks';
import type { ColorStack } from '../../../../src/domain/variants/hexa-sort/color-stack';
import type { PlaceStack } from '../../../../src/domain/variants/hexa-sort/place-stack';
import type { SortView } from '../../../../src/domain/variants/hexa-sort/sort-state';
import { StackCleared } from '../../../../src/domain/variants/hexa-sort/stack-cleared';
import { TileCount } from '../../../../src/domain/variants/hexa-sort/tile-count';
import { errorOf, gameUseCases } from '../../application/game-use-cases';
import { square, squareTopology, type SquareCoord } from '../../engine/square-topology';
import { delivered } from '../../engine/value-receiver';
import type { SortRow } from '../../mothers/move-sort-mother';
import {
  names,
  placeFrom,
  row,
  sortFactory,
  sortGame,
  sortState,
} from '../../variants/hexa-sort/sort-game';
import { stackClearedDataOf } from '../../variants/hexa-sort/stack-cleared';
import { sortViewData } from '../../variants/view-data';
import { type AppliesMoves, MovesTestingApi } from './moves-testing-api';
import { turnLinesOf } from './turn-lines';

type SortResult = MoveResult<ColorStack, SquareCoord, unknown>;

// The color names of each column of a row of `length` cells after a move, from the bottom to
// the top. A cell with no stack, or with an empty stack, gives `[]`.
function rowOf(result: SortResult, length: number): string[][] {
  const at = (col: number) =>
    result.cells.find(([c]) => squareTopology.key(c).equals(squareTopology.key(square(col, 0))));
  return Array.from({ length }, (_, col) => names(at(col)?.[1]));
}

// The moves of a Hexa Sort game that starts from a chosen row of square cells, with the rules
// of Hexa Sort and the scoring that `SortFactory` gives a game (issue #495).
export class SortMovesTestingApi extends MovesTestingApi<
  ColorStack,
  SquareCoord,
  PlaceStack<SquareCoord>
> {
  private moves: AppliesMoves<ColorStack, SquareCoord, PlaceStack<SquareCoord>> | undefined;
  private length = 0;
  private readonly givenRefusals: Result<SortResult>[] = [];

  protected applyMove(): AppliesMoves<ColorStack, SquareCoord, PlaceStack<SquareCoord>> {
    if (this.moves === undefined) throw new RangeError('No given method opened a game.');
    return this.moves;
  }

  givenARow({ length, content, offered, goalsNeeded = 5 }: SortRow): this {
    const factory = sortFactory();
    const { games, applyMove } = gameUseCases(factory, this.eventPublisher());
    const board = row(
      length,
      content.map(([col, cell]): [SquareCoord, ColorStack] => [square(col, 0), cell]),
    );
    games.replace(sortGame(sortState({ board, offered, goalsNeeded }), factory.createScoring()));
    this.moves = applyMove;
    this.length = length;
    return this;
  }

  // A placement of the Given part: the stack of the tray slot `slot` goes on the column `col`.
  givenAPlacedStack(slot: number, col: number): this {
    return this.givenAPlayedMove(placeFrom(slot, col));
  }

  // A placement of the Given part that the rules must refuse. The case checks the answer with
  // `thenTheGivenMovesWereRejected()`.
  givenARefusedPlacement(slot: number, col: number): this {
    return this.arrange(async () => {
      this.givenRefusals.push(await this.applyMove().execute({ move: placeFrom(slot, col) }));
    });
  }

  // Puts the stack of the tray slot `slot` on the column `col`.
  whenAStackIsPlaced(slot: number, col: number): Promise<this> {
    return this.whenAMoveIsPlayed(placeFrom(slot, col));
  }

  thenTheRowShows(stacks: string[][]): this {
    expect(rowOf(this.value(), this.length)).toEqual(stacks);
    return this;
  }

  // The count of cleared stacks that the Sort view of the answer delivers.
  thenTheClearedStacksAre(count: number): this {
    expect(sortViewData(this.value().payload as SortView).goalsDone).toEqual(
      ClearedStacks.of(count),
    );
    return this;
  }

  // Each refused placement of the Given part answered `move-rejected`.
  thenTheGivenMovesWereRejected(): this {
    expect(this.givenRefusals.map((result) => errorOf(result).code)).toEqual(
      this.givenRefusals.map(() => 'move-rejected'),
    );
    return this;
  }

  thenTheMoveCountIs(count: number): this {
    expect(this.value().moves).toEqual(Moves.of(count));
    return this;
  }

  thenTheTrayShows(tray: (ColorStack | undefined)[]): this {
    expect(sortViewData(this.value().payload as SortView).tray).toEqual(tray);
    return this;
  }

  // The cell key and the height of each `StackCleared` event. The height is a count of tiles.
  // The `StackPlaced` and `RunTransferred` events of the turns do not count here (#293).
  thenTheClearedStackEventsAre(expected: { at: string; height: number }[]): this {
    expect(
      this.events()
        .filter((event) => event instanceof StackCleared)
        .map((event) => {
          const data = stackClearedDataOf<SquareCoord>(event);
          return { at: delivered(squareTopology.key(data.at)), height: data.height };
        }),
    ).toEqual(expected.map(({ at, height }) => ({ at, height: TileCount.of(height) })));
    return this;
  }

  // No event of the turns clears a stack. A placement still gives its `StackPlaced` event (#293).
  thenNoStackIsCleared(): this {
    expect(this.events().filter((event) => event instanceof StackCleared)).toEqual([]);
    return this;
  }

  // One line for each event that the answer of the last move gives, in the order of the turn (#293).
  thenTheTurnGives(lines: readonly string[]): this {
    expect(
      turnLinesOf(this.value().events ?? [], (at: SquareCoord) => squareTopology.key(at)),
    ).toEqual(lines);
    return this;
  }
}
