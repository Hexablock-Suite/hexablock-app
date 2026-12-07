import { useImperativeHandle, useRef, type ComponentRef, type ReactNode, type Ref } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import {
  cellBoxOf,
  coordAt,
  coveredBy,
  frameOf,
  placesNear,
  type BoardLayout,
  type ScreenPoint,
} from '../../adapters/board/board-layout';
import { pieceColors } from '../ui/theme';
import { CellOutline } from './cell-outline';
import type { CellRenderer } from './cell-renderer';
import { PIECE_SCALE } from './space-cell-renderer';
import { StonePlatform } from './stone-platform';

// What a drag asks the board on the screen (issue #291).
export interface BoardTarget<TCoord> {
  // The diameter of the circle inside a cell of this board.
  readonly cellSize: number;
  // Measures the board in the window and gives `found` the board at that place. The measure
  // comes after this call returns. A drag measures the board once, when it starts.
  measure(found: (board: MeasuredBoard<TCoord>) => void): void;
}

// A board at its measured place in the window (#291). It answers with no new measure, so a drag
// asks it at each move of the pointer.
export interface MeasuredBoard<TCoord> {
  // The spaces that can take the cell `anchor` of a part whose origin is on the point `point` of
  // the window, the first guess first (`placesNear()`). A part with no anchor, of one cell, takes
  // the space under the point. A point on no space gives none.
  placesFor(point: ScreenPoint, anchor: TCoord | undefined): readonly TCoord[];
  // The spaces that a part covers with its cell `anchor` on the space `at`: `cells` are the cells
  // of the part around its origin (`coveredBy()`).
  covered(at: TCoord, cells: readonly TCoord[], anchor: TCoord): readonly TCoord[];
}

// The preview of a dragged part (#291): the spaces that it would cover, and whether the rules
// accept the place. `turn` changes with each new preview, so a red preview shakes again.
export interface BoardPreview<TCoord> {
  readonly spaces: readonly TCoord[];
  readonly fits: boolean;
  readonly turn: number;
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
  // The preview of a dragged part, which the move controls give during a drag (#291).
  readonly preview?: BoardPreview<TCoord>;
}

// The motion of a board (#293): it wraps the whole board, for a shake, and the drawing of each space,
// for the motion of that space. `useBoardMotion()` of `board-motion.tsx` builds it from the animation
// of the view model. This interface imports no animation library, so a board with no motion, such
// as a tray preview of the move controls, loads none.
// Since #291 it also wraps the preview of a drag, so a red preview shakes.
// `raised(at)` lifts the space `at` over the other spaces while it moves across them, for the slide
// of a Merge tile (#293).
export interface BoardMotion<TCoord> {
  board(children: ReactNode): ReactNode;
  space(at: TCoord, size: number, children: ReactNode): ReactNode;
  raised(at: TCoord): boolean;
  preview(turn: number, fits: boolean, children: ReactNode): ReactNode;
  // The score effects of the last move over the board (#294), with `spotOf`, the center of a
  // space in the box of the board. A board with no effects leaves it out.
  effects?(spotOf: (at: TCoord) => ScreenPoint): ReactNode;
}

// The motion of a board that does not move.
const STILL: BoardMotion<never> = {
  board: (children) => children,
  space: (_at, _size, children) => children,
  raised: () => false,
  preview: (_turn, _fits, children) => children,
};

// The opacity of the preview, as in the team prototype: the slot or the piece under it still shows.
// Each space of the preview takes the share of its outline that a piece takes.
const PREVIEW_OPACITY = 0.55;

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
// With `preview`, each space of the preview takes a piece of the outline of its cell over its
// drawing: green when the rules accept the place and red when they reject it (#291). It takes no
// press, and the screen reader skips it. `motion` shakes a red preview. The color is the only
// branch, so the board still asks no figure and no game.
export function BoardView<TCellView, TCoord>({
  cells,
  layout,
  renderer,
  label,
  onPressSpace = ignoreSpace,
  ref,
  motion = STILL,
  base = false,
  preview,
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
    measure: (found) => {
      board.current?.measureInWindow((x, y) => {
        // The point of the board under the point `point` of the window, moved by `step`.
        const onBoard = (point: ScreenPoint, step: ScreenPoint = { x: 0, y: 0 }) => ({
          x: point.x - x + left + step.x,
          y: point.y - y + top + step.y,
        });
        found({
          placesFor: (point, anchor) => {
            if (anchor !== undefined) {
              return placesNear(layout, coords, onBoard(point, layout.centerOf(anchor)), anchor);
            }
            const space = coordAt(layout, coords, onBoard(point));
            return space === undefined ? [] : [space];
          },
          covered: (at, partCells, anchor) => coveredBy(layout, coords, at, partCells, anchor),
        });
      });
    },
  }));
  // The keys of the spaces of the preview. The center of each cell is unique.
  const keyOf = (at: TCoord) => {
    const center = layout.centerOf(at);
    return `${center.x},${center.y}`;
  };
  const previewed = new Set(preview?.spaces.map(keyOf));
  const boxOf = (center: { x: number; y: number }) => ({
    left: center.x - size / 2 - left,
    top: center.y - size / 2 - top,
    width: size,
    height: size,
  });
  return motion.board(
    <View ref={board} accessibilityLabel={label} style={[styles.board, { width, height }]}>
      {base ? <StonePlatform layout={layout} coords={coords} /> : null}
      {placed.map(({ at, cell, center, shape }) => (
        <Pressable
          key={`${center.x},${center.y}`}
          accessible={false}
          onPress={() => onPressSpace(at, cell)}
          style={[styles.cell, boxOf(center), motion.raised(at) ? styles.raised : null]}
        >
          {motion.space(at, size, renderer.render(cell, shape))}
        </Pressable>
      ))}
      {motion.effects?.((at) => {
        const center = layout.centerOf(at);
        return { x: center.x - left, y: center.y - top };
      })}
      {preview === undefined || previewed.size === 0 ? null : (
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[StyleSheet.absoluteFill, styles.preview]}
        >
          {motion.preview(
            preview.turn,
            preview.fits,
            placed
              .filter(({ center }) => previewed.has(`${center.x},${center.y}`))
              .map(({ center, shape }) => (
                <View
                  key={`${center.x},${center.y}`}
                  testID={preview.fits ? 'preview-fits' : 'preview-rejected'}
                  style={[styles.cell, boxOf(center)]}
                >
                  <CellOutline
                    shape={shape}
                    layers={[
                      {
                        scale: PIECE_SCALE,
                        fill: preview.fits ? pieceColors.green : pieceColors.red,
                      },
                    ]}
                  />
                </View>
              )),
          )}
        </View>
      )}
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
  preview: {
    opacity: PREVIEW_OPACITY,
  },
  raised: {
    zIndex: 1,
  },
});
