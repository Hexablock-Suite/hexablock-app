import { BoardShape } from '../domain/engine/geometry/board-shape';
import type { GeometryFactory } from '../domain/engine/geometry/geometry-factory';
import { CellNode, ShapeGroup } from '../domain/engine/geometry/shape-node';
import { Turns } from '../domain/engine/geometry/turns';
import { Piece } from '../domain/engine/board/piece';
import type { ILevelReader, ILevelSection } from '../domain/progress/level-section';
import { ElapsedTime } from '../domain/shared/elapsed-time';
import { Moves } from '../domain/shared/moves';
import type {
  FitLevelBuilder,
  FitWitnessPlacement,
} from '../domain/variants/hexa-fit/fit-level-builder';
import { FitStarThreshold } from '../domain/variants/hexa-fit/fit-stars';
import { PieceId } from '../domain/variants/hexa-fit/piece-id';
import { valueOf } from './delivered';
import { fieldsOf } from './level-fields';

const NO_SECTION = 'The section of a Fit level needs a figure, pieces, a witness and stars.';
const NO_ITEM = 'A Fit level needs a list of one item or more in each field.';
const BAD_CELL = 'A cell of a Fit level is a list of numbers.';
const BAD_PIECE = 'A piece of a Fit level needs a text id and cells.';
const BAD_PLACEMENT = 'A placement of a Fit witness needs a piece id, a rotation and an offset.';
const BAD_STAR = 'A star of a Fit level needs a move count and a time.';

// The reader of the section of a Hexa Fit level (DS-6, issues #166 and #525): the figure,
// the pieces, the witness and the stars. It gives each part to its step of `FitLevelBuilder`,
// in this order.
// It checks each field that it reads at runtime, because a level file has no compile-time types.
// A value that it refuses goes into the error as its `cause` (issue #237).
// The geometry of the board figure turns each cell into a coordinate, so the root gives the
// reader the geometry of the builder. The builder checks the rules of the level, A5 among them.
export class FitSectionReader<TCoord> implements ILevelReader<FitLevelBuilder<TCoord>> {
  constructor(private readonly geometry: GeometryFactory<TCoord>) {}

  read(section: ILevelSection, builder: FitLevelBuilder<TCoord>): void {
    const { figure, pieces, witness, stars } = fieldsOf(
      valueOf<unknown>(section),
      ['figure', 'pieces', 'witness', 'stars'],
      (cause) => new RangeError(NO_SECTION, { cause }),
    );
    builder
      .withFigure(this.figureOf(figure))
      .withPieces(this.piecesOf(pieces))
      .withWitness(this.witnessOf(witness))
      .withStars(starsIn(stars));
  }

  // Each cell is a coordinate of the figure.
  private figureOf(figure: unknown): BoardShape<TCoord> {
    return BoardShape.of(listOf(figure).map((cell) => this.coordOf(cell)));
  }

  // Each piece is a text id and its cells, relative to the origin of the piece.
  private piecesOf(pieces: unknown): Piece<PieceId, TCoord>[] {
    return listOf(pieces).map((piece) => {
      const { id, cells } = fieldsOf(
        piece,
        ['id', 'cells'],
        (cause) => new RangeError(BAD_PIECE, { cause }),
      );
      if (typeof id !== 'string') throw new RangeError(BAD_PIECE, { cause: piece });
      const shape = new ShapeGroup(listOf(cells).map((cell) => new CellNode(this.coordOf(cell))));
      return new Piece(shape, PieceId.of(id));
    });
  }

  // Each placement holds the piece id, the count of rotation steps and the offset (A5).
  private witnessOf(witness: unknown): FitWitnessPlacement<TCoord>[] {
    return listOf(witness).map((entry) => {
      const { piece, rotation, at } = fieldsOf(
        entry,
        ['piece', 'rotation', 'at'],
        (cause) => new RangeError(BAD_PLACEMENT, { cause }),
      );
      if (typeof piece !== 'string' || typeof rotation !== 'number') {
        throw new RangeError(BAD_PLACEMENT, { cause: entry });
      }
      return [PieceId.of(piece), Turns.of(rotation), this.coordOf(at)] as const;
    });
  }

  // The geometry turns the values of one cell into a coordinate and checks them.
  private coordOf(cell: unknown): TCoord {
    if (!Array.isArray(cell) || !cell.every((value) => typeof value === 'number')) {
      throw new RangeError(BAD_CELL, { cause: cell });
    }
    return this.geometry.createCoord(cell);
  }
}

// Each threshold holds a move count and a time in milliseconds, from the first star up.
function starsIn(stars: unknown): FitStarThreshold[] {
  return listOf(stars).map((threshold) => {
    const { maxMoves, maxElapsedMs } = fieldsOf(
      threshold,
      ['maxMoves', 'maxElapsedMs'],
      (cause) => new RangeError(BAD_STAR, { cause }),
    );
    if (typeof maxMoves !== 'number' || typeof maxElapsedMs !== 'number') {
      throw new RangeError(BAD_STAR, { cause: threshold });
    }
    return FitStarThreshold.of({
      maxMoves: Moves.of(maxMoves),
      maxElapsedMs: ElapsedTime.ofMs(maxElapsedMs),
    });
  });
}

// A JSON list of one item or more. Any other value throws a RangeError with the value as `cause`.
function listOf(value: unknown): readonly unknown[] {
  if (!Array.isArray(value) || value.length === 0) throw new RangeError(NO_ITEM, { cause: value });
  return value;
}
