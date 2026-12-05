import { useState } from 'react';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { SortIntent } from '../../adapters/sort-move-mapper';
import type { SortCellView, SortPayloadView } from '../../adapters/sort-state-mapper';
import type { CellShape } from '../../adapters/board/board-layout';
import { StackStone } from '../board/sort-cell-renderer';
import type { MoveControls, MoveControlsProps } from './move-controls';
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
export class SortControls<TCoord> implements MoveControls<
  TCoord,
  SortCellView,
  SortPayloadView,
  SortIntent<TCoord>
> {
  constructor(private readonly preview: CellShape) {}

  render(props: SortProps<TCoord>): ReactNode {
    return <SortPlay {...props} preview={this.preview} />;
  }
}

function SortPlay<TCoord>({
  model,
  texts,
  play,
  board,
  preview,
}: SortProps<TCoord> & { readonly preview: CellShape }) {
  const [choice, choose] = useState<{ tray: SortPayloadView['tray']; slot: number }>();
  const payload = model.payload;
  const tray = payload?.tray;
  // The presenter keeps the tray on rejection and replaces it on success.
  // So a placed stack leaves the choice.
  const selected = choice?.tray === tray ? choice?.slot : undefined;
  const onPressSpace = (at: TCoord, cell: SortCellView) => {
    if (selected !== undefined && cell.colors.length === 0) play({ slot: selected, at });
  };

  return (
    <>
      {board(onPressSpace)}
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
              return (
                <Pressable
                  key={label}
                  accessibilityRole="radio"
                  accessibilityLabel={label}
                  accessibilityState={{ checked, disabled: empty }}
                  disabled={empty}
                  onPress={() => choose(checked ? undefined : { tray, slot: index })}
                  style={[styles.face, checked && styles.selected]}
                >
                  {empty ? null : (
                    <View style={{ width: preview.inner, height: preview.inner }}>
                      <StackStone colors={slot.colors} shape={preview} />
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
        </WoodTray>
      )}
    </>
  );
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
