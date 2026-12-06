import { useState } from 'react';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { SortIntent } from '../../adapters/sort-move-mapper';
import type { SortCellView, SortPayloadView } from '../../adapters/sort-state-mapper';
import type { CellShape } from '../../adapters/board/board-layout';
import { StackStone } from '../board/sort-cell-renderer';
import type { MoveControls, MoveControlsProps } from './move-controls';
import { DragLayer, DragSource, usePieceDrag } from './piece-drag';
import { lip, palette, radius, display, space } from './theme';
import { WoodTray } from './wood';

type SortProps<TCoord> = MoveControlsProps<
  TCoord,
  SortCellView,
  SortPayloadView,
  SortIntent<TCoord>
>;

// The move controls of Hexa Sort (classes.md decision 14, issues #176 and #353). Below the board,
// a wood sign shows what to do next, the tray of three stacks and the goals.
// A press on a stack of the tray chooses it, and a press on a free space places it:
// the same two-tap input as Hexa Fit. The press on the space sends a `SortIntent` with
// the index of the chosen slot and the space through `GamePresenter.onMove()` (#405),
// and `SortMoveMapper` of layer 3 builds the `PlaceStack`. An empty slot takes no press.
// Since #291 the player can also drag a stack of the tray onto a space, as the drag of Hexa Lines
// (`usePieceDrag()`). A copy of the stack, in the shape of a cell of the board, follows the pointer.
// A release on a space sends the same intent as a press on that space, so the rules decide it,
// and a release anywhere else sends nothing. An empty slot gives no drag.
// `stackShape` is the shape of a stack of the tray, and `shapeOf` gives the shape of the origin cell
// of the figure at the cell size of the board, for the copy.
export class SortControls<TCoord> implements MoveControls<
  TCoord,
  SortCellView,
  SortPayloadView,
  SortIntent<TCoord>
> {
  constructor(
    private readonly stackShape: CellShape,
    private readonly shapeOf: (cellSize: number) => CellShape,
  ) {}

  render(props: SortProps<TCoord>): ReactNode {
    return <SortPlay {...props} stackShape={this.stackShape} shapeOf={this.shapeOf} />;
  }
}

function SortPlay<TCoord>({
  model,
  texts,
  play,
  board,
  preview,
  stackShape,
  shapeOf,
}: SortProps<TCoord> & {
  readonly stackShape: CellShape;
  readonly shapeOf: (cellSize: number) => CellShape;
}) {
  const [choice, choose] = useState<{ tray: SortPayloadView['tray']; slot: number }>();
  const payload = model.payload;
  const tray = payload?.tray;
  // The presenter keeps the tray on rejection and replaces it on success.
  // So a placed stack leaves the choice.
  const selected = choice?.tray === tray ? choice?.slot : undefined;
  const onPressSpace = (at: TCoord, cell: SortCellView) => {
    if (selected !== undefined && cell.colors.length === 0) play({ slot: selected, at });
  };

  const drag = usePieceDrag<TCoord, SortIntent<TCoord>>(tray, play, preview);

  return (
    <DragLayer
      point={drag.point}
      copy={drag.copy}
      previewing={drag.preview !== undefined && drag.preview.spaces.length > 0}
    >
      {board(onPressSpace, drag.target, drag.preview)}
      {payload === undefined || tray === undefined ? null : (
        <WoodTray style={styles.sign}>
          <View style={styles.row}>
            <Text accessibilityLiveRegion="polite" style={styles.hint}>
              {texts[hintOf(tray, selected)]}
            </Text>
            <View accessible accessibilityLiveRegion="polite" style={styles.goals}>
              <Text style={styles.label}>{texts['play.sort.goals']}</Text>
              <Text style={styles.progress}>{`${payload.goalsDone} / ${payload.goalsNeeded}`}</Text>
            </View>
          </View>
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel={texts['play.sort.tray']}
            style={styles.tray}
          >
            {tray.map((slot, index) => {
              const label = `${texts['play.sort.stack']} ${index + 1}`;
              const empty = slot.colors.length === 0;
              const checked = index === selected;
              const face = (endsDrag: () => boolean) => (
                <Pressable
                  accessibilityRole="radio"
                  accessibilityLabel={label}
                  accessibilityState={{ checked, disabled: empty }}
                  disabled={empty}
                  onPress={() => {
                    if (!endsDrag()) choose(checked ? undefined : { tray, slot: index });
                  }}
                  style={[styles.face, checked && styles.selected]}
                >
                  {empty ? null : (
                    <View
                      style={[
                        { width: stackShape.inner, height: stackShape.inner },
                        drag.dragged === label && styles.away,
                      ]}
                    >
                      <StackStone colors={slot.colors} shape={stackShape} />
                    </View>
                  )}
                </Pressable>
              );
              if (empty) return <View key={label}>{face(() => false)}</View>;
              return (
                <DragSource
                  key={label}
                  {...drag.handlersOf(label, {
                    copy: (cellSize) => copyOf(slot.colors, shapeOf(cellSize)),
                    intentAt: (at) => ({ slot: index, at }),
                  })}
                >
                  {face}
                </DragSource>
              );
            })}
          </View>
        </WoodTray>
      )}
    </DragLayer>
  );
}

// The copy of a dragged stack in the cell shape `shape`. The center of the circle inside the cell
// goes on the point of the drag, so the space under that point takes the stack, as a press does.
function copyOf(colors: readonly string[], shape: CellShape) {
  return {
    corner: { x: -shape.inner / 2, y: -shape.inner / 2 },
    view: (
      <View style={{ width: shape.inner, height: shape.inner }}>
        <StackStone colors={colors} shape={shape} />
      </View>
    ),
  };
}

// What the player does next: choose a stack, place the chosen stack, or nothing,
// because the tray is empty and the source has ended.
function hintOf(
  tray: SortPayloadView['tray'],
  selected: number | undefined,
): 'play.sort.hint.empty' | 'play.sort.hint.pick' | 'play.sort.hint.place' {
  if (tray.every((slot) => slot.colors.length === 0)) return 'play.sort.hint.empty';
  return selected === undefined ? 'play.sort.hint.pick' : 'play.sort.hint.place';
}

const styles = StyleSheet.create({
  sign: { alignSelf: 'stretch' },
  row: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
  },
  // The tray of the prototype (#678): the stacks sit on the light panel with no box of their own,
  // and the chosen stack rises a little in a ring of ink.
  tray: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    justifyContent: 'space-around',
    gap: space.xs,
    marginTop: space.xs,
  },
  face: {
    minWidth: 72,
    minHeight: 64,
    alignItems: 'center',
    justifyContent: 'center',
    borderColor: 'transparent',
    borderWidth: 3,
    borderRadius: radius.sm,
  },
  selected: { borderColor: palette.ink, transform: [{ translateY: -lip.sm }] },
  // The dragged stack leaves a faint mark in its place of the tray.
  away: { opacity: 0.25 },
  hint: { flex: 1, color: palette.inkMuted, ...display, fontSize: 13 },
  goals: { alignItems: 'center' },
  label: {
    color: palette.inkMuted,
    ...display,
    fontSize: 13,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  progress: { color: palette.ink, ...display, fontSize: 22 },
});
