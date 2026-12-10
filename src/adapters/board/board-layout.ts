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

// The coordinate of `coords` under the point `at` of the board, or `undefined` when the point
// is on no cell (issue #291). The nearest center gives the cell, because the side that two
// neighbors share lies halfway between their centers on each figure. The point must also be
// inside the outline of that cell, so a point outside the board gives no cell.
// Source: AI (Claude Code) wrote `coordAt()`, `coveredBy()` and `placesNear()`. The record names no
// outside source (docs/ai-usage-log.md, rows of 2026-12-04 and 2026-12-06, #291).
export function coordAt<TCoord>(
  layout: BoardLayout<TCoord>,
  coords: readonly TCoord[],
  at: ScreenPoint,
): TCoord | undefined {
  let nearest: { coord: TCoord; offset: ScreenPoint; distance: number } | undefined;
  for (const coord of coords) {
    const center = layout.centerOf(coord);
    const offset = { x: at.x - center.x, y: at.y - center.y };
    const distance = Math.hypot(offset.x, offset.y);
    if (nearest === undefined || distance < nearest.distance) {
      nearest = { coord, offset, distance };
    }
  }
  if (nearest === undefined || !isInside(layout.outlineOf(nearest.coord), nearest.offset)) {
    return undefined;
  }
  return nearest.coord;
}

// The spaces of `coords` that a part covers when its cell `anchor` goes on the space `at` (issue
// #291): the space under the center of each cell of `cells`, the cells of the part around its
// origin, moved by the step from the center of `anchor` to the center of `at`. A cell over no
// space gives no space. It reads only the layout, so the preview of a drag serves every figure
// with no branch on it. `at` must take the anchor (`placesNear()`), so the step moves each cell
// onto a cell of the same shape.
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
    const space = coordAt(layout, coords, {
      x: center.x + to.x - from.x,
      y: center.y + to.y - from.y,
    });
    return space === undefined ? [] : [space];
  });
}

// How far from the center of a space the center of a neighbor lies, at most, in cell sizes. Two
// spaces that share a side have their inner circles touch, so their centers lie one cell size
// apart on every figure; the margin keeps a rounding error inside.
const NEIGHBOR_REACH = 1.25;

// The spaces of `coords` that can take the cell `anchor` of a dragged part whose anchor is on the
// point `at` of the board, the nearest to the point first (issue #291). A space takes the anchor
// when its outline is the outline of the anchor, so the step from one to the other moves every
// cell of the part onto a cell of the same shape. On hexagons and squares every space takes it:
// the answer is the space under the point. On triangles only the spaces that point the way of the
// anchor take it, so a point over a space that points the other way gives the neighbors of that
// space that take the anchor, and the preview of the drag asks the rules about each one in turn.
// A point on no space gives no space. It reads only the layout, so it names no figure.
export function placesNear<TCoord>(
  layout: BoardLayout<TCoord>,
  coords: readonly TCoord[],
  at: ScreenPoint,
  anchor: TCoord,
): TCoord[] {
  const under = coordAt(layout, coords, at);
  if (under === undefined) return [];
  const shape = layout.outlineOf(anchor);
  const takes = (space: TCoord) => sameOutline(layout.outlineOf(space), shape);
  if (takes(under)) return [under];
  const center = layout.centerOf(under);
  const reach = layout.cellSize() * NEIGHBOR_REACH;
  const distance = (from: ScreenPoint, to: ScreenPoint) => Math.hypot(to.x - from.x, to.y - from.y);
  return coords
    .filter((space) => space !== under && takes(space))
    .filter((space) => distance(layout.centerOf(space), center) <= reach)
    .sort((a, b) => distance(layout.centerOf(a), at) - distance(layout.centerOf(b), at));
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

// True when `point` is inside the convex polygon of `corners`, clockwise on the screen,
// or on one of its sides. So the point is never on the left of a side.
function isInside(corners: readonly ScreenPoint[], point: ScreenPoint): boolean {
  return corners.every((from, index) => {
    const to = corners[(index + 1) % corners.length];
    return (to.x - from.x) * (point.y - from.y) - (to.y - from.y) * (point.x - from.x) >= 0;
  });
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
