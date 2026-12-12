import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { LinesIntent } from '../../adapters/lines-move-mapper';
import type { LinesCellView, LinesPayloadView } from '../../adapters/lines-state-mapper';
import { fittedCellSize } from '../../adapters/board/board-fit';
import { cellBoxOf, frameOf, type BoardLayout } from '../../adapters/board/board-layout';
import { BoardView } from '../board/board-view';
import type { CellRenderer } from '../board/cell-renderer';
import { LinesStone } from '../board/lines-cell-renderer';
import type { MoveControls, MoveControlsProps } from './move-controls';
import type { DragPart } from './piece-drag';
import { lip, palette, radius, display, space } from './theme';
import { WoodTray } from './wood';

type LinesProps<TCoord> = MoveControlsProps<
  TCoord,
  LinesCellView,
  LinesPayloadView<TCoord>,
  LinesIntent<TCoord>
>;

const PREVIEW = 44;
const PREVIEW_RENDERER: CellRenderer<string> = {
  render: (color, shape) => <LinesStone color={color} shape={shape} />,
};

// The move controls of Hexa Lines (classes.md decision 14, issue #174). The player picks
// a piece of the tray and presses a space. The press sends a `LinesIntent` through
// `GamePresenter.onMove()`: the index of the piece and the pressed space (#405).
// `LinesMoveMapper` of layer 3 builds the `PlacePiece`, with the step of the board figure
// from the pressed space to the offset of the move.
// Since #291 the player can also drag a tray piece onto a space (statement §1.1). The stage gives
// the drag with `dragArea()`, as for the Fit pieces and the Sort stacks. A copy of the piece, at the
// cell size of the board, follows the pointer, with the origin of the piece on the point. A
// release on a space sends the same intent as a press on that space, so the rules decide it. A
// release anywhere else sends nothing, and the copy goes back to the tray (#825). During the drag
// the board draws the piece on the place where it would land, green or red, and it marks the lines
// that the placement would clear.
// `origin` is the origin cell of the figure, the anchor of a dragged piece: the space of a press
// takes it. On triangles a release over a space that points the other way plays on the neighbor
// that the preview shows, so the move plays where the player sees it.
export class LinesControls<TCoord> implements MoveControls<
  TCoord,
  LinesCellView,
  LinesPayloadView<TCoord>,
  LinesIntent<TCoord>
> {
  constructor(private readonly origin: TCoord) {}

  render(props: LinesProps<TCoord>) {
    return <LinesPlay {...props} origin={this.origin} />;
  }
}

function LinesPlay<TCoord>({
  model,
  texts,
  layoutOf,
  play,
  board,
  dragArea,
  origin,
}: LinesProps<TCoord> & { readonly origin: TCoord }) {
  const [choice, choose] = useState<{ tray: LinesPayloadView<TCoord>['tray']; index: number }>();
  const tray = model.payload?.tray;
  // The presenter keeps the tray on rejection and replaces it on success.
  const selected = choice?.tray === tray ? choice?.index : undefined;
  // It stays the same during a drag, so a new preview draws no space of the board again.
  const onPressSpace = (at: TCoord) => {
    if (selected !== undefined) play({ position: selected, at });
  };
  // The index of a drag names a piece of the tray that the drag started on.
  const partOf = (
    piece: LinesPayloadView<TCoord>['tray'][number],
    index: number,
  ): DragPart<TCoord, LinesIntent<TCoord>, LinesCellView> => ({
    copy: (cellSize) => copyOf(piece, layoutOf(cellSize), texts['play.lines.piece']),
    landing: { color: piece.color },
    cells: piece.cells,
    anchor: origin,
    intentAt: (at) => ({ position: index, at }),
  });
  return dragArea(tray, (drag) => (
    <>
      {board(onPressSpace, drag.target, drag.preview)}
      {tray === undefined ? null : (
        <WoodTray>
          <Text accessibilityLiveRegion="polite" style={styles.hint}>
            {texts[selected === undefined ? 'play.lines.hint.pick' : 'play.lines.hint.place']}
          </Text>
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel={texts['play.lines.tray']}
            style={styles.tray}
          >
            {tray.map((piece, index) => {
              const label = `${texts['play.lines.piece']} ${index + 1}`;
              const unit = layoutOf(1);
              const boxes = piece.cells.map((at) => cellBoxOf(unit, at));
              const height =
                Math.max(...boxes.map(({ origin, shape }) => origin.y + shape.height)) -
                Math.min(...boxes.map(({ origin }) => origin.y));
              const size = Math.min(
                fittedCellSize(piece.cells, layoutOf, PREVIEW, PREVIEW),
                PREVIEW / height,
              );
              const checked = index === selected;
              return drag.source(label, partOf(piece, index), (endsDrag) => (
                <Pressable
                  accessibilityRole="radio"
                  accessibilityLabel={label}
                  accessibilityState={{ checked }}
                  onPress={() => {
                    if (!endsDrag()) choose(checked ? undefined : { tray, index });
                  }}
                  style={[styles.piece, checked && styles.selected]}
                >
                  <View
                    pointerEvents="none"
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                    style={drag.dragged === label && styles.away}
                  >
                    <PieceBoard piece={piece} layout={layoutOf(size)} label={label} />
                  </View>
                </Pressable>
              ));
            })}
          </View>
        </WoodTray>
      )}
    </>
  ));
}

// One piece drawn as a board of its own cells: in the tray and in the copy of a drag.
function PieceBoard<TCoord>({
  piece,
  layout,
  label,
}: {
  readonly piece: LinesPayloadView<TCoord>['tray'][number];
  readonly layout: BoardLayout<TCoord>;
  readonly label: string;
}) {
  return (
    <BoardView
      cells={piece.cells.map((at) => [at, piece.color] as const)}
      layout={layout}
      renderer={PREVIEW_RENDERER}
      label={label}
    />
  );
}

// The copy of a dragged piece. The origin of the piece, the point (0, 0) of the layout,
// goes on the point of the drag, so the space under that point takes the origin, as a press does.
function copyOf<TCoord>(
  piece: LinesPayloadView<TCoord>['tray'][number],
  layout: BoardLayout<TCoord>,
  label: string,
) {
  const { origin, width, height } = frameOf(layout, piece.cells);
  return {
    corner: origin,
    width,
    height,
    view: <PieceBoard piece={piece} layout={layout} label={label} />,
  };
}

// The tray of the prototype (#678): the pieces sit on the light panel with no box of their own,
// and the chosen piece rises a little in a ring of ink, so the choice shows with no color alone.
const styles = StyleSheet.create({
  hint: { color: palette.inkMuted, ...display, fontSize: 13, textAlign: 'center' },
  tray: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    justifyContent: 'space-around',
    gap: space.xs,
    marginTop: space.xs,
  },
  piece: {
    minWidth: 72,
    minHeight: 64,
    alignItems: 'center',
    justifyContent: 'center',
    borderColor: 'transparent',
    borderWidth: 3,
    borderRadius: radius.sm,
  },
  selected: { borderColor: palette.ink, transform: [{ translateY: -lip.sm }] },
  // The dragged piece leaves a faint mark in its place of the tray.
  away: { opacity: 0.25 },
});
