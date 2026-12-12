import { Piece } from '../../../src/domain/engine/board/piece';
import { BoardShape } from '../../../src/domain/engine/geometry/board-shape';
import { HexGeometry } from '../../../src/domain/engine/geometry/hex-geometry';
import { hex, type HexCoord } from '../../../src/domain/engine/geometry/hex-topology';
import { CellNode, ShapeGroup } from '../../../src/domain/engine/geometry/shape-node';
import { Turns } from '../../../src/domain/engine/geometry/turns';
import { TopologyId } from '../../../src/domain/shared/topology-id';
import { FitLevel } from '../../../src/domain/variants/hexa-fit/fit-level';
import {
  PlaceFitPiece,
  RemoveFitPiece,
  RotateFitPiece,
} from '../../../src/domain/variants/hexa-fit/fit-move';
import { PieceId } from '../../../src/domain/variants/hexa-fit/piece-id';
import { delivered } from '../engine/value-receiver';
import { square } from '../engine/square-topology';
import { A, B } from '../variants/hexa-fit/fit-game';

// The Hexa Fit moves and levels of the move tests (issue #495).

const hexTopology = new HexGeometry().createTopology();

// A chiral piece of 4 cells and a figure of its mirror image. No turn of the piece is the mirror
// image, so the piece fits the figure only when it is mirrored.
const CHIRAL_PIECE = [hex(0, 0), hex(1, 0), hex(1, 1), hex(2, 1)];
const MIRROR_FIGURE = [hex(0, 0), hex(0, 1), hex(1, 1), hex(1, 2)];

// The 6 cells of the figure of the bundled level `fit-01`.
const FIT_01_FIGURE = [hex(0, 0), hex(1, 0), hex(2, 0), hex(0, 1), hex(1, 1), hex(2, 1)];

// One move to try, with a name that tells the turn and the cell.
export interface FitTry {
  readonly name: string;
  readonly move: PlaceFitPiece<HexCoord>;
}

// Every turn of the piece `id`, with its origin on every cell of `figure`.
function everyPlacement(id: PieceId, figure: readonly HexCoord[]): FitTry[] {
  const tries: FitTry[] = [];
  for (let rotation = 0; rotation < 6; rotation += 1) {
    for (const at of figure) {
      tries.push({
        name: `${rotation} at ${delivered(hexTopology.key(at))}`,
        move: new PlaceFitPiece(id, Turns.of(rotation), at),
      });
    }
  }
  return tries;
}

// A case can name a piece by its text, such as `'b'` (#862).
export const pieceIdOf = (piece: PieceId | string): PieceId =>
  typeof piece === 'string' ? PieceId.of(piece) : piece;

export const FitMoveMother = {
  place: (piece: PieceId | string, rotation: number, q: number, r: number) =>
    new PlaceFitPiece(pieceIdOf(piece), Turns.of(rotation), hex(q, r)),
  rotate: (id: PieceId, steps: number) => new RotateFitPiece(id, Turns.of(steps)),
  remove: (id: PieceId) => new RemoveFitPiece(id),
  // A piece `z`, which no level has, at (2, 1).
  placeAPieceOfNoLevel: () => new PlaceFitPiece(PieceId.of('z'), Turns.of(0), hex(2, 1)),
  // The two moves of the three-domino level on the square row.
  firstDomino: () => new PlaceFitPiece(A, Turns.of(0), square(0, 0)),
  secondDomino: () => new PlaceFitPiece(B, Turns.of(0), square(2, 0)),
  // The first domino goes on the row and comes off it `times` times: two moves each time.
  firstDominoOnAndOff: (times: number) =>
    Array.from({ length: times }, () => [
      new PlaceFitPiece(A, Turns.of(0), square(0, 0)),
      new RemoveFitPiece(A),
    ]).flat(),
  // A level on the hexagon: the figure `MIRROR_FIGURE` and the one piece `a` with the cells
  // `CHIRAL_PIECE`.
  mirrorLevel: () => {
    const piece = new Piece(new ShapeGroup(CHIRAL_PIECE.map((c) => new CellNode(c))), A);
    return FitLevel.of(TopologyId.hex, BoardShape.of(MIRROR_FIGURE), [piece], []);
  },
  everyPlacementOnTheMirrorFigure: (id: PieceId) => everyPlacement(id, MIRROR_FIGURE),
  everyPlacementOnFit01: (id: PieceId) => everyPlacement(id, FIT_01_FIGURE),
};
