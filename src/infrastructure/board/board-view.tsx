import { useImperativeHandle, useRef, type ComponentRef, type ReactNode, type Ref } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import {
  cellBoxOf,
  coveredBy,
  dropSpacesOf,
  frameOf,
  type BoardLayout,
  type DropSpace,
  type ScreenPoint,
} from '../../adapters/board/board-layout';
import type { CellRenderer } from './cell-renderer';
import { ClearedMark, LandingStone } from './landing-preview';
import { StonePlatform } from './stone-platform';

// What a drag asks the board on the screen (issue #291).
export interface BoardTarget<TCoord> {
  // Measures the board in the window and gives `found` the board at that place. The measure
  // comes after this call returns. A drag measures the board once, when it starts.
  measure(found: (board: MeasuredBoard<TCoord>) => void): void;
}

// A board at its measured place in the window (#291). It answers with no new measure.
export interface MeasuredBoard<TCoord> {
  // The spaces of the board, in the order of the positions of `dropSpaces()`.
  readonly spaces: readonly TCoord[];
  // The spaces as plain data of the window, for the drop of a part whose cell `anchor` takes the
  // space (`dropSpacesOf()`). A drag gives them once to the UI thread, which looks for the space
  // under the part at each move with no call of this object (#825). A part of one cell has no
  // anchor.
  dropSpaces(anchor: TCoord | undefined): readonly DropSpace[];
  // The spaces that a part covers with its cell `anchor` on the space `at`: `cells` are the cells
  // of the part around its origin (`coveredBy()`).
  covered(at: TCoord, cells: readonly TCoord[], anchor: TCoord): readonly TCoord[];
}

// The preview of a dragged part (#291): the spaces that it would cover, and whether the rules
// accept the place. `cell` is the cell view of the part on each of them, so the board draws the
// part itself where it lands (#825). `cleared` holds the spaces that the move would clear, which
// the rules give. `turn` changes with each new preview, so a red preview shakes again.
export interface BoardPreview<TCoord, TCellView> {
  readonly spaces: readonly TCoord[];
  readonly cell: TCellView;
  readonly fits: boolean;
  readonly cleared: readonly TCoord[];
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
  readonly motion?: BoardMotion<TCoord, TCellView>;
  // Whether the board stands on its stone platform (#678). The game stage asks for it, and a tray
  // preview of the move controls draws its cells alone.
  readonly base?: boolean;
  // The preview of a dragged part, which the move controls give during a drag (#291).
  readonly preview?: BoardPreview<TCoord, TCellView>;
}

// The motion of a board (#293): it wraps the whole board, for a shake, and the drawing of each space,
// for the motion of that space. `useBoardMotion()` of `board-motion.tsx` builds it from the animation
// of the view model. This interface imports no animation library, so a board with no motion, such
// as a tray preview of the move controls, loads none.
// Since #291 it also wraps the preview of a drag, so a red preview shakes.
// `raised(at)` says how high the space `at` stands over the other spaces, 0 for a space at rest: a
// tile that a swipe pulls stands over the free spaces (#825), and a tile that slides across the
// board stands over every other one (#293).
// `space()` takes the cell view of the space and `draw`, which draws a view there, because a space of
// a cascade can show an older view first (#857).
export interface BoardMotion<TCoord, TCellView = unknown> {
  board(children: ReactNode): ReactNode;
  space(at: TCoord, size: number, cell: TCellView, draw: (cell: TCellView) => ReactNode): ReactNode;
  raised(at: TCoord): number;
  preview(turn: number, fits: boolean, children: ReactNode): ReactNode;
  // The parts of a space that travel to another space, over the board (#857), with `drawOn`, which
  // draws a view on a space of the board. A board with no such part leaves it out.
  travels?(drawOn: (at: TCoord, cell: TCellView) => ReactNode): ReactNode;
  // The score effects of the last move over the board (#294), with `spotOf`, the center of a
  // space in the box of the board. A board with no effects leaves it out.
  effects?(spotOf: (at: TCoord) => ScreenPoint): ReactNode;
}

// The motion of a board that does not move.
const STILL: BoardMotion<never, never> = {
  board: (children) => children,
  space: (_at, _size, cell, draw) => draw(cell),
  raised: () => 0,
  preview: (_turn, _fits, children) => children,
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
// Its `motion` moves the spaces and the whole board for the animation of the last answer (#293), and
// draws over the spaces the runs of a cascade that travel between them (#857).
// With `base`, the stone platform of `StonePlatform` draws first, behind the cells (#678).
// With `preview`, the renderer draws the dragged part on each space where it would land, and
// `LandingStone` marks it green when the rules accept the place and red when they reject it (#291,
// #825). `ClearedMark` marks each space that the move would clear. The preview takes no press, and
// the screen reader skips it. `motion` shakes a red preview. The board still asks no figure and no
// game: the cell view of the part comes with the preview, and the rules name the cleared spaces.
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
  const coords = cells.map(([at]) => at);
  const {
    origin: { x: left, y: top },
    width,
    height,
  } = frameOf(layout, coords);
  const board = useRef<ComponentRef<typeof View>>(null);
  useImperativeHandle(ref, () => ({
    measure: (found) => {
      board.current?.measureInWindow((x, y) => {
        // The top left corner of the board is the point (left, top) of the layout.
        const origin = { x: x - left, y: y - top };
        found({
          spaces: coords,
          dropSpaces: (anchor) => dropSpacesOf(layout, coords, anchor, origin),
          covered: (at, partCells, anchor) => coveredBy(layout, coords, at, partCells, anchor),
        });
      });
    },
  }));
  // The place and the outline of each space of `spaces`.
  const placedOn = (spaces: readonly TCoord[]) =>
    spaces.map((at) => placeOf(layout, at, left, top));
  return motion.board(
    <View ref={board} accessibilityLabel={label} style={[styles.board, { width, height }]}>
      {base ? <StonePlatform layout={layout} coords={coords} /> : null}
      <BoardSpaces
        cells={cells}
        layout={layout}
        renderer={renderer}
        motion={motion}
        onPressSpace={onPressSpace}
        left={left}
        top={top}
      />
      {motion.travels?.((at, cell) => {
        const { box, shape } = placeOf(layout, at, left, top);
        return <View style={[styles.cell, box]}>{renderer.render(cell, shape)}</View>;
      })}
      {motion.effects?.((at) => {
        const center = layout.centerOf(at);
        return { x: center.x - left, y: center.y - top };
      })}
      {preview === undefined || preview.spaces.length === 0 ? null : (
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={StyleSheet.absoluteFill}
        >
          {motion.preview(
            preview.turn,
            preview.fits,
            placedOn(preview.spaces).map(({ key, box, shape }) => (
              <View
                key={key}
                testID={preview.fits ? 'preview-fits' : 'preview-rejected'}
                style={[styles.cell, box]}
              >
                <LandingStone fits={preview.fits} shape={shape}>
                  {renderer.render(preview.cell, shape)}
                </LandingStone>
              </View>
            )),
          )}
          {placedOn(preview.cleared).map(({ key, box, shape }) => (
            <View key={key} testID="preview-cleared" style={[styles.cell, box]}>
              <ClearedMark shape={shape} />
            </View>
          ))}
        </View>
      )}
    </View>,
  );
}

// The place of the cell `at` on the board whose top left corner is the point (`left`, `top`) of
// `layout`: its touch box around the inner circle, and its shape. The center of each cell is unique,
// so it is also the React key.
function placeOf<TCoord>(layout: BoardLayout<TCoord>, at: TCoord, left: number, top: number) {
  const size = layout.cellSize();
  const center = layout.centerOf(at);
  return {
    key: `${center.x},${center.y}`,
    box: {
      left: center.x - size / 2 - left,
      top: center.y - size / 2 - top,
      width: size,
      height: size,
    },
    shape: cellBoxOf(layout, at).shape,
  };
}

// The spaces of a board. They are a component of their own, so a new preview of a drag draws the
// spaces no second time: the JS thread does this work for each new place under the finger (#825).
function BoardSpaces<TCellView, TCoord>({
  cells,
  layout,
  renderer,
  motion,
  onPressSpace,
  left,
  top,
}: {
  readonly cells: readonly (readonly [TCoord, TCellView])[];
  readonly layout: BoardLayout<TCoord>;
  readonly renderer: CellRenderer<TCellView>;
  readonly motion: BoardMotion<TCoord, TCellView>;
  readonly onPressSpace: (at: TCoord, cell: TCellView) => void;
  readonly left: number;
  readonly top: number;
}) {
  return cells.map(([at, cell]) => {
    const { key, box, shape } = placeOf(layout, at, left, top);
    return (
      <Pressable
        key={key}
        accessible={false}
        onPress={() => onPressSpace(at, cell)}
        style={[styles.cell, box, { zIndex: motion.raised(at) }]}
      >
        {motion.space(at, layout.cellSize(), cell, (view) => renderer.render(view, shape))}
      </Pressable>
    );
  });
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
