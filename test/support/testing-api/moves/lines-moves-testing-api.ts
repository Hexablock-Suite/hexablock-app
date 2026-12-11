import type { Piece } from '../../../../src/domain/engine/board/piece';
import type { Color } from '../../../../src/domain/engine/color';
import type { Outcome } from '../../../../src/domain/engine/events/outcome';
import { HexGeometry } from '../../../../src/domain/engine/geometry/hex-geometry';
import { hex, type HexCoord } from '../../../../src/domain/engine/geometry/hex-topology';
import type { GridTopology } from '../../../../src/domain/engine/geometry/grid-topology';
import { RegionSize } from '../../../../src/domain/engine/geometry/region-size';
import { CellNode } from '../../../../src/domain/engine/geometry/shape-node';
import type { LineCount } from '../../../../src/domain/variants/hexa-lines/line-count';
import { LinesCleared } from '../../../../src/domain/variants/hexa-lines/lines-cleared';
import {
  LinesFactory,
  LinesSettings,
} from '../../../../src/domain/variants/hexa-lines/lines-factory';
import { PlacePiece } from '../../../../src/domain/variants/hexa-lines/place-piece';
import { TrayPosition } from '../../../../src/domain/variants/hexa-lines/tray-position';
import { gameUseCases } from '../../application/game-use-cases';
import { squareTopology, type SquareCoord } from '../../engine/square-topology';
import { LinesMoveMother } from '../../mothers/move-lines-mother';
import { delivered } from '../../engine/value-receiver';
import { linesClearedDataOf } from '../../variants/hexa-lines/lines-cleared';
import { piecePlacedDataOf } from '../../variants/hexa-lines/piece-placed';
import { linesViewData } from '../../variants/view-data';
import { linesFactory, linesGame, linesState, red } from '../../variants/hexa-lines/lines-game';
import type { LinesView } from '../../../../src/domain/variants/hexa-lines/lines-state';
import { type AppliesMoves, MovesTestingApi } from './moves-testing-api';

// The cells and the tray of a chosen board.
export interface LinesBoard<TCoord> {
  readonly filled: readonly TCoord[];
  readonly tray: Piece<Color, TCoord>[];
  readonly source?: readonly Piece<Color, TCoord>[];
}

// The moves of a Hexa Lines game that starts from a chosen board, with the rules and the scoring
// that `LinesFactory` gives a game (issue #495).
export abstract class LinesMovesTestingApi<TCoord> extends MovesTestingApi<
  Color,
  TCoord,
  PlacePiece<TCoord>
> {
  private moves: AppliesMoves<Color, TCoord, PlacePiece<TCoord>> | undefined;
  private previewPlacement:
    | ((move: PlacePiece<TCoord>) => Promise<number | undefined | null>)
    | undefined;
  private previewAccepted: number | undefined | null = null;

  protected abstract topology(): GridTopology<TCoord>;

  // Only the rules and the scoring of the factory play: the case chooses the board.
  protected abstract factoryFor(size: number): LinesFactory<TCoord>;

  protected applyMove(): AppliesMoves<Color, TCoord, PlacePiece<TCoord>> {
    if (this.moves === undefined) throw new RangeError('No given method opened a game.');
    return this.moves;
  }

  givenABoard(size: number, board: LinesBoard<TCoord>): this {
    const factory = this.factoryFor(size);
    const { games, applyMove, previewMove } = gameUseCases(factory, this.eventPublisher());
    const initial = linesState(this.topology(), size, board);
    games.replace(linesGame(initial, factory.createScoring()).engine);
    this.moves = applyMove;
    this.previewPlacement = async (move) => {
      const result = await previewMove.execute({ moves: [move] });
      return result.ok ? result.value.accepted : null;
    };
    return this;
  }

  // Places the piece at the tray position `position` with its origin on `at`.
  givenAPlacedPiece(at: TCoord, position = 0): this {
    return this.givenAPlayedMove(new PlacePiece(TrayPosition.of(position), at));
  }

  whenAPieceIsPlaced(at: TCoord, position = 0): Promise<this> {
    return this.whenAMoveIsPlayed(new PlacePiece(TrayPosition.of(position), at));
  }

  async whenAPiecePlacementIsPreviewed(at: TCoord, position = 0): Promise<this> {
    if (this.previewPlacement === undefined) {
      throw new RangeError('No given method opened a game.');
    }
    this.previewAccepted = await this.previewPlacement(
      new PlacePiece(TrayPosition.of(position), at),
    );
    return this;
  }

  thenThePreviewRejectsThePlacement(): this {
    expect(this.previewAccepted).toBeUndefined();
    return this;
  }

  thenTheTraySizesAre(...sizes: number[]): this {
    expect(
      this.values().map((value) => linesViewData(value.payload as LinesView<TCoord>).tray.length),
    ).toEqual(sizes);
    return this;
  }

  thenTheOccupiedCellsAre(...cells: TCoord[]): this {
    const actual = this.value()
      .cells.map(([cell]) => delivered(this.topology().key(cell)))
      .sort();
    const expected = cells.map((cell) => delivered(this.topology().key(cell))).sort();
    expect(actual).toEqual(expected);
    return this;
  }

  // The event at `index` is a `PiecePlaced` event on the spaces `spaces`, in any order (#293).
  thenAnEventPlacesAPieceOn(index: number, spaces: readonly TCoord[]): this {
    const keys = (cells: readonly TCoord[]) =>
      cells.map((c) => delivered(this.topology().key(c))).sort();
    expect(keys(piecePlacedDataOf<TCoord>(this.events()[index]).spaces)).toEqual(keys(spaces));
    return this;
  }

  // No event of the turns clears a line. A placement still gives its `PiecePlaced` event (#293).
  thenNoLineIsCleared(): this {
    expect(this.events().filter((event) => event instanceof LinesCleared)).toEqual([]);
    return this;
  }

  // The event at `index` is a `LinesCleared` event of `lines` lines.
  thenAnEventClearsLines(index: number, lines: LineCount): this {
    expect(linesClearedDataOf<TCoord>(this.events()[index]).lines).toEqual(lines);
    return this;
  }

  // The event at `index` is a `LinesCleared` event whose cells are exactly `cells`, in any
  // order, and each one once: the keys are sorted without dropping a repeated one, so a cell
  // that the event carries twice shows in the comparison (LIN-10).
  thenAnEventClearsExactlyTheCells(index: number, cells: readonly TCoord[]): this {
    const keys = (list: readonly TCoord[]) =>
      list.map((c) => delivered(this.topology().key(c))).sort();
    expect(keys(linesClearedDataOf<TCoord>(this.events()[index]).cells)).toEqual(keys(cells));
    return this;
  }
}

// What a placement on the hexagon shows: the lines and the cells of each `LinesCleared` event,
// the occupied cells after the move and the outcome.
export interface HexPlacement {
  readonly cleared: { lines: LineCount; cells: string[] }[];
  readonly occupied: string[];
  readonly outcome: Outcome;
}

export class HexLinesMovesTestingApi extends LinesMovesTestingApi<HexCoord> {
  private readonly hexTopology = new HexGeometry().createTopology();

  protected topology(): GridTopology<HexCoord> {
    return this.hexTopology;
  }

  protected factoryFor(size: number): LinesFactory<HexCoord> {
    return new LinesFactory(
      new HexGeometry(),
      LinesSettings.of(RegionSize.of(size), [new CellNode(hex(0, 0))], [red]),
    );
  }

  thenThePlacementShows(expected: HexPlacement): this {
    const result = this.value();
    expect({
      cleared: this.events()
        .filter((event) => event instanceof LinesCleared)
        .map((event) => {
          const data = linesClearedDataOf<HexCoord>(event);
          return { lines: data.lines, cells: LinesMoveMother.hexKeys(data.cells) };
        }),
      occupied: LinesMoveMother.hexKeys(result.cells.map(([c]) => c)),
      outcome: result.outcome,
    }).toEqual(expected);
    return this;
  }
}

// A game on a square board, with the factory of a 3 × 3 board.
export class SquareLinesMovesTestingApi extends LinesMovesTestingApi<SquareCoord> {
  protected topology(): GridTopology<SquareCoord> {
    return squareTopology;
  }

  protected factoryFor(_size: number): LinesFactory<SquareCoord> {
    return linesFactory();
  }
}
