import { HexGeometry } from '../../../src/domain/engine/geometry/hex-geometry';
import { hex, type HexCoord } from '../../../src/domain/engine/geometry/hex-topology';
import { square, squareTopology, type SquareCoord } from '../engine/square-topology';
import { delivered } from '../engine/value-receiver';
import { linesState, piece } from '../variants/hexa-lines/lines-game';

// The Hexa Lines boards and pieces of the move tests (issue #495).

const hexTopology = new HexGeometry().createTopology();

export const LinesMoveMother = {
  // The cell (q, r) of a hexagon.
  hexAt: (q: number, r: number): HexCoord => hex(q, r),
  // The cell (col, row) of a square board.
  squareAt: (col: number, row: number): SquareCoord => square(col, row),
  // The keys of the cells, sorted, so a test compares boards by value.
  hexKeys: (cells: readonly HexCoord[]): string[] =>
    cells.map((c) => delivered(hexTopology.key(c))).sort(),
  // A hexagon of 7 cells: the center and its six neighbors. Through the center, each of the three
  // hex axes has one line of 3 cells. The case fills the two ends of the line on `axis`,
  // and a piece of one cell on the center fills the line. No other line is full.
  hexLineOf: (axis: 'q' | 'r' | 's'): [HexCoord, HexCoord] => {
    if (axis === 'q') return [hex(-1, 0), hex(1, 0)];
    if (axis === 'r') return [hex(0, -1), hex(0, 1)];
    return [hex(-1, 1), hex(1, -1)];
  },
  // A piece of one cell on the hexagon.
  hexDot: () => piece(hex(0, 0)),
  // A piece of one cell on the square board.
  one: () => piece(square(0, 0)),
  // A piece of 2 cells in a row.
  two: () => piece(square(0, 0), square(1, 0)),
  // A piece of 2 × 2 cells. On a 3 × 3 board with the center filled, no place fits it.
  twoByTwo: () => piece(square(0, 0), square(1, 0), square(0, 1), square(1, 1)),
  // A piece of 3 cells in a row. On a 3 × 3 board it fits only on a row with no filled cell.
  three: () => piece(square(0, 0), square(1, 0), square(2, 0)),
  // A 4 × 4 square board. A piece of one cell on (0, 3) fills the row 3, and a piece of one cell
  // on (0, 0) fills the row 0. No column is full before or after these placements.
  row0AndRow3OpenAtColumn0: () => [
    square(1, 0),
    square(2, 0),
    square(3, 0),
    square(1, 3),
    square(2, 3),
    square(3, 3),
  ],
  // A 3 × 3 square board where a piece of two cells on (0, 0) and (1, 0) fills
  // the row 0 and the columns 0 and 1. The row 1, the row 2 and the column 2 stay open.
  threeLineBoard: () =>
    linesState(squareTopology, 3, {
      filled: [square(2, 0), square(0, 1), square(1, 1), square(0, 2), square(1, 2)],
      tray: [piece(square(0, 0), square(1, 0)), piece(square(0, 0))],
    }),
};
