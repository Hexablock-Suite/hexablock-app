import type { ValueReceiver } from '../../domain/shared/value-receiver';

// A point on the screen, in density-independent pixels. `x` grows to the right, and `y` grows down.
export interface ScreenPoint {
  readonly x: number;
  readonly y: number;
}

// The screen layout of one board figure (D4, D11, classes.md decision 17, issues #165 and #296).
// The topology of the domain does the coordinate calculations of a figure.
// Its layout does the screen side in layer 3, so the domain knows no screen.
// The layout is a pure conversion, so it imports no package (docs/architecture/layers.md).
// One layout exists per figure: `HexLayout`, `SquareLayout` and `TriangleLayout`.
// `BoardView` reads only this interface, so it never branches on the figure.
// Each cell holds the largest circle that fits inside it. `cellSize()` gives the diameter
// of that circle, and `centerOf()` gives its center. The center of the origin cell is (0, 0).
// `outlineOf()` gives the corners of the cell around that center, clockwise on the screen.
// A hexagon has six corners, a square four and a triangle three. A triangle points up or down
// as its coordinate does. Two neighbor cells share one whole side, so the outlines of a board
// touch with no gap and no overlap.
export interface BoardLayout<TCoord> {
  cellSize(): number;
  centerOf(at: TCoord): ScreenPoint;
  outlineOf(at: TCoord): readonly ScreenPoint[];
}

// The shape of one cell in its box (issue #296). The box is the smallest rectangle
// that holds the outline. `corners` and `center` start at the top left corner of the box.
// `center` is the center of the circle inside the cell, and `inner` is the diameter of that circle.
// A cell renderer draws the outline from `corners` and puts a mark, such as a number, at `center`.
// `BoardView` hands the renderer a touch box of the side `inner` around the inner circle,
// so the renderer places the box of the shape over it, and the outline can reach past it.
export interface CellShape {
  readonly width: number;
  readonly height: number;
  readonly corners: readonly ScreenPoint[];
  readonly center: ScreenPoint;
  readonly inner: number;
}

// The box of the cell `at` of `layout`: its top left corner on the board and the shape in it.
export interface CellBox {
  readonly origin: ScreenPoint;
  readonly shape: CellShape;
}

// The box of the cell `at` of `layout`. It reads only the interface, so it serves every figure.
export function cellBoxOf<TCoord>(layout: BoardLayout<TCoord>, at: TCoord): CellBox {
  const center = layout.centerOf(at);
  const outline = layout.outlineOf(at);
  const xs = outline.map(({ x }) => x);
  const ys = outline.map(({ y }) => y);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  return {
    origin: { x: center.x + left, y: center.y + top },
    shape: {
      width: Math.max(...xs) - left,
      height: Math.max(...ys) - top,
      corners: outline.map(({ x, y }) => ({ x: x - left, y: y - top })),
      center: { x: -left, y: -top },
      inner: layout.cellSize(),
    },
  };
}

// The frame of a board: the smallest rectangle that holds the outline of each cell of `coords`.
// `origin` is its top left corner on the board. A board with no coordinate has an empty frame.
export interface BoardFrame {
  readonly origin: ScreenPoint;
  readonly width: number;
  readonly height: number;
}

// The frame of the board of `coords` in `layout`. It reads only the interface.
export function frameOf<TCoord>(
  layout: BoardLayout<TCoord>,
  coords: readonly TCoord[],
): BoardFrame {
  const boxes = coords.map((at) => cellBoxOf(layout, at));
  const left = Math.min(...boxes.map(({ origin }) => origin.x));
  const top = Math.min(...boxes.map(({ origin }) => origin.y));
  // With no cell, the minimum is Infinity and the maximum is -Infinity, so the frame is empty.
  return {
    origin: { x: left, y: top },
    width: Math.max(
      0,
      Math.max(...boxes.map(({ origin, shape }) => origin.x + shape.width)) - left,
    ),
    height: Math.max(
      0,
      Math.max(...boxes.map(({ origin, shape }) => origin.y + shape.height)) - top,
    ),
  };
}

// The spaces of `coords` that a part covers when its cell `anchor` goes on the space `at` (issue
// #291): the space under the center of each cell of `cells`, the cells of the part around its
// origin, moved by the step from the center of `anchor` to the center of `at`. A cell over no
// space gives no space. It reads only the layout, so the preview of a drag serves every figure
// with no branch on it. `at` must take the anchor (`dropSpacesOf()`), so the step moves each cell
// onto a cell of the same shape.
// Source: AI (Claude Code) wrote `coveredBy()` and `dropSpacesOf()`. The record names no outside
// source (docs/ai-usage-log.md, rows of 2026-12-04 and 2026-12-06, #291, and of 2026-12-11, #825).
export function coveredBy<TCoord>(
  layout: BoardLayout<TCoord>,
  coords: readonly TCoord[],
  at: TCoord,
  cells: readonly TCoord[],
  anchor: TCoord,
): TCoord[] {
  const to = layout.centerOf(at);
  const from = layout.centerOf(anchor);
  return cells.flatMap((cell) => {
    const center = layout.centerOf(cell);
    const moved = { x: center.x + to.x - from.x, y: center.y + to.y - from.y };
    // The step puts a center on a center, so half a cell is a wide margin for a rounding error.
    const space = coords.find(
      (coord) => distance(layout.centerOf(coord), moved) < layout.cellSize() / 2,
    );
    return space === undefined ? [] : [space];
  });
}

// How far from the center of a space the center of a neighbor lies, at most, in cell sizes. Two
// spaces that share a side have their inner circles touch, so their centers lie one cell size
// apart on every figure; the margin keeps a rounding error inside.
const NEIGHBOR_REACH = 1.25;

// One space of a board for the drop of one part (#291, #825). It is plain data, so the screen can
// look for the space under a dragged part with no call of a layout or of a coordinate.
// `center` is the place of the origin of the part when its anchor is on the center of the space.
// `outline` holds the corners of the space around that center, clockwise on the screen.
// `takers` holds the positions in the list of the spaces that can take the anchor of the part when
// the part is over this space: the space itself, or the neighbors of a triangle that points the
// other way. The space nearest to the part is the first guess, and the rules choose among them.
export interface DropSpace {
  readonly center: ScreenPoint;
  readonly outline: readonly ScreenPoint[];
  readonly takers: readonly number[];
}

// The spaces of `coords` for the drop of a part whose cell `anchor` takes the space, in the order
// of `coords`. A part of one cell gives no anchor: each space takes it. `origin` is the point of
// the window of the center (0, 0) of `layout`, so the places are points of the window.
// A space takes the anchor when its outline is the outline of the anchor, so the step from one to
// the other moves every cell of the part onto a cell of the same shape. On hexagons and squares
// every space takes it. On triangles only the spaces that point the way of the anchor take it, and
// a space that points the other way names its neighbors that do.
// It reads only the layout, so it names no figure. A drag calls it once, when it starts.
export function dropSpacesOf<TCoord>(
  layout: BoardLayout<TCoord>,
  coords: readonly TCoord[],
  anchor: TCoord | undefined,
  origin: ScreenPoint,
): DropSpace[] {
  const shape = anchor === undefined ? undefined : layout.outlineOf(anchor);
  const step = anchor === undefined ? { x: 0, y: 0 } : layout.centerOf(anchor);
  const reach = layout.cellSize() * NEIGHBOR_REACH;
  const spaces = coords.map((at) => {
    const center = layout.centerOf(at);
    const outline = layout.outlineOf(at);
    return { center, outline, takes: shape === undefined || sameOutline(outline, shape) };
  });
  return spaces.map(({ center, outline, takes }, position) => ({
    center: { x: origin.x + center.x - step.x, y: origin.y + center.y - step.y },
    outline,
    takers: takes
      ? [position]
      : spaces.flatMap((other, index) =>
          other.takes && distance(other.center, center) <= reach ? [index] : [],
        ),
  }));
}

// The distance between two points of the board.
function distance(from: ScreenPoint, to: ScreenPoint): number {
  return Math.hypot(to.x - from.x, to.y - from.y);
}

// True when two outlines have the same corners, in the same order, up to a rounding error.
function sameOutline(one: readonly ScreenPoint[], other: readonly ScreenPoint[]): boolean {
  return (
    one.length === other.length &&
    one.every(({ x, y }, index) => {
      const corner = other[index];
      return Math.abs(corner.x - x) < 1e-6 && Math.abs(corner.y - y) < 1e-6;
    })
  );
}

// A coordinate that delivers its two values, as the three coordinates of the domain do.
export interface DeliversValues {
  deliverTo(receiver: ValueReceiver<readonly [number, number]>): void;
}

// The two values that `at` delivers. A coordinate that delivers none throws an Error.
export function valuesOf(at: DeliversValues): readonly [number, number] {
  let values: readonly [number, number] | undefined;
  at.deliverTo({
    receive: (delivered) => {
      values = delivered;
    },
  });
  if (values === undefined) throw new Error('The coordinate delivered no values.');
  return values;
}
