import { Color } from '../../../src/domain/engine/color';
import { HexGeometry } from '../../../src/domain/engine/geometry/hex-geometry';
import { hex } from '../../../src/domain/engine/geometry/hex-topology';
import { CellNode, ShapeGroup } from '../../../src/domain/engine/geometry/shape-node';
import { SquareGeometry } from '../../../src/domain/engine/geometry/square-geometry';
import { TriangleGeometry } from '../../../src/domain/engine/geometry/triangle-geometry';

const COLORS = [Color.of('red'), Color.of('blue'), Color.of('green'), Color.of('yellow')] as const;

// Figures, shapes and colors of a Lines board (issue #495).
export const GameBoardMother = {
  hexFigure: () => new HexGeometry(),
  squareFigure: () => new SquareGeometry(),
  triangleFigure: () => new TriangleGeometry(),
  // The four colors of the registered Lines games.
  linesColors: () => COLORS,
  oneCellShape: () => new CellNode(hex(0, 0)),
  twoCellShape: () => new ShapeGroup([new CellNode(hex(0, 0)), new CellNode(hex(1, 0))]),
};
