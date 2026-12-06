import { useImperativeHandle, useRef, type ComponentRef, type ReactNode, type Ref } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import {
  cellBoxOf,
  coordAt,
  frameOf,
  type BoardLayout,
  type ScreenPoint,
} from '../../adapters/board/board-layout';
import type { CellRenderer } from './cell-renderer';
import { StonePlatform } from './stone-platform';

// What a drag asks the board on the screen (issue #291).
export interface BoardTarget<TCoord> {
  // The diameter of the circle inside a cell of this board.
  readonly cellSize: number;
  // Gives to `found` the coordinate of the space under the point `point` of the window,
  // or `undefined` when the point is on no space. The measure of the board gives the answer,
  // so it can come after this call returns.
  coordUnder(point: ScreenPoint, found: (at: TCoord | undefined) => void): void;
}

export interface BoardViewProps<TCellView, TCoord> {
  // One pair of a coordinate and a cell view for each space to draw: the `cells` of
  // `GameViewModel` (#170). The state mapper of the game builds each cell view.
  readonly cells: readonly (readonly [TCoord, TCellView])[];
  // The screen layout of the board figure.
  readonly layout: BoardLayout<TCoord>;
  // The cell renderer of the variant.
  readonly renderer: CellRenderer<TCellView>;
  // The accessible name of the board, a text of the catalog (APP-FR-11).
  readonly label: string;
  // Takes a press on a space: the coordinate and the cell view of the space (#175).
  // The move controls of a variant give it. A board with no handler plays nothing.
  readonly onPressSpace?: (at: TCoord, cell: TCellView) => void;
  // Gives the move controls the `BoardTarget` of this board, so a drag can drop on it (#291).
  readonly ref?: Ref<BoardTarget<TCoord>>;
  // The motion of the board (#293). The game stage gives it, and a board with none does not move.
  readonly motion?: BoardMotion<TCoord>;
  // Whether the board stands on its stone platform (#678). The game stage asks for it, and a tray
  // preview of the move controls draws its cells alone.
  readonly base?: boolean;
}

// The motion of a board (#293): it wraps the whole board, for a shake, and the drawing of each space,
// for the motion of that space. `useBoardMotion()` of `board-motion.tsx` builds it from the animation
// of the view model. This interface imports no animation library, so a board with no motion, such
// as a tray preview of the move controls, loads none.
export interface BoardMotion<TCoord> {
  board(children: ReactNode): ReactNode;
  space(at: TCoord, size: number, children: ReactNode): ReactNode;
}

// The motion of a board that does not move.
const STILL: BoardMotion<never> = {
  board: (children) => children,
  space: (_at, _size, children) => children,
};

// The handler of a board with no move controls: a press plays nothing.
function ignoreSpace(): void {}

// Draws the cells of a board of any figure (D3, D4, issues #165 and #296).
// It reads only the pairs that it takes and never calls a method of `Board` or of a photo (#234).
// The layout of the figure gives the place and the outline of each cell.
// Each cell gets a square touch box around its inner circle, with the side `cellSize()`.
// The touch boxes of two neighbors hold no center of the other, so a press never reaches
// a neighbor. The renderer of the variant draws the cell and its outline over that box,
// and the outline can reach past it (#296). `BoardView` never asks which figure
// or which game it draws, so it holds no branch on them.
// The frame of the board wraps the outlines of the cells that it draws.
// So the leftmost outline starts at the left side of the frame, and the topmost at its top side.
// The center of each cell is unique, so it is also the React key of the box.
// Each box takes a press and hands its coordinate and its cell view to `onPressSpace` (#175).
// The board carries the accessible name, so the screen reader skips each box.
// Its ref gives a `BoardTarget`, which finds the space under a point of the window (#291).
// Its `motion` moves the spaces and the whole board for the animation of the last answer (#293).
// With `base`, the stone platform of `StonePlatform` draws first, behind the cells (#678).
export function BoardView<TCellView, TCoord>({
  cells,
  layout,
  renderer,
  label,
  onPressSpace = ignoreSpace,
  ref,
  motion = STILL,
  base = false,
}: BoardViewProps<TCellView, TCoord>) {
  const size = layout.cellSize();
  const placed = cells.map(([at, cell]) => ({
    at,
    cell,
    center: layout.centerOf(at),
    ...cellBoxOf(layout, at),
  }));
  const coords = cells.map(([at]) => at);
  const {
    origin: { x: left, y: top },
    width,
    height,
  } = frameOf(layout, coords);
  const board = useRef<ComponentRef<typeof View>>(null);
  useImperativeHandle(ref, () => ({
    cellSize: size,
    coordUnder: (point, found) => {
      board.current?.measureInWindow((x, y) => {
        found(coordAt(layout, coords, { x: point.x - x + left, y: point.y - y + top }));
      });
    },
  }));
  return motion.board(
    <View ref={board} accessibilityLabel={label} style={[styles.board, { width, height }]}>
      {base ? <StonePlatform layout={layout} coords={coords} /> : null}
      {placed.map(({ at, cell, center, shape }) => (
        <Pressable
          key={`${center.x},${center.y}`}
          accessible={false}
          onPress={() => onPressSpace(at, cell)}
          style={[
            styles.cell,
            {
              left: center.x - size / 2 - left,
              top: center.y - size / 2 - top,
              width: size,
              height: size,
            },
          ]}
        >
          {motion.space(at, size, renderer.render(cell, shape))}
        </Pressable>
      ))}
    </View>,
  );
}

const styles = StyleSheet.create({
  board: {
    position: 'relative',
  },
  cell: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
