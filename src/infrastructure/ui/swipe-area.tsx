import type { ReactNode } from 'react';
import { StyleSheet, View, type AccessibilityActionEvent } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { ScreenWay } from '../../adapters/merge-slide-ways';
import type { BoardPull } from '../board/board-motion';
import { useReducedMotion } from '../reduced-motion';
import { easeOut } from './motion';
import { swipedWay } from './slide-input';
import { duration } from './theme';

// The tiles move this share of the way that the finger goes, up to a share of a cell (#825). So they
// reach their farthest place near the length from which a swipe plays, and no tile looks as if it
// has left its space.
const PULL_SHARE = 0.4;
const LARGEST_PULL_CELLS = 0.22;
// The tiles turn to a new direction in this time, so they never jump from one to the other.
const PULL_MS = duration.tap;
// The tiles let go in the time of the slide of the board.
const RELEASE_MS = duration.fast;

// What the controls of a game give to the swipe area of the stage.
export interface SwipeAreaProps {
  readonly ways: readonly ScreenWay[];
  // The accessible name of the board.
  readonly label: string;
  // The text of the catalog that names the slide of `way`.
  readonly actionLabel: (way: ScreenWay) => string;
  readonly onSwipe: (way: ScreenWay) => void;
  readonly children: ReactNode;
}

// The pull of a swipe on the tiles of the board: no pull at rest. The stage keeps it, gives it to
// the swipe area, which moves it, and to the motion of the board, which draws it.
export function useBoardPull(): BoardPull {
  return { x: useSharedValue(0), y: useSharedValue(0) };
}

// The pull of a finger that moved `dx` to the right and `dy` down, on the way of `angles` nearest
// to its angle: the way along which the finger has gone the farthest. The first of two equal ways
// wins, as in `nearestWay()`.
function pullAlong(
  angles: readonly number[],
  dx: number,
  dy: number,
  largest: number,
): { readonly x: number; readonly y: number } {
  'worklet';
  let pull = { x: 0, y: 0 };
  let farthest = 0;
  for (const angle of angles) {
    const along = dx * Math.cos(angle) + dy * Math.sin(angle);
    if (along <= farthest + 1e-9) continue;
    farthest = along;
    const length = Math.min(largest, along * PULL_SHARE);
    pull = { x: Math.cos(angle) * length, y: Math.sin(angle) * length };
  }
  return pull;
}

// The area of the board that takes a swipe (issue #292). While the finger moves, the tiles follow
// it a little along the way nearest to its angle, on the UI thread (#825). When the finger lifts,
// the swipe gives that way to `onSwipe`, which plays the slide, and the tiles let go. A swipe
// shorter than the threshold, or a gesture that the system cancels, plays nothing, and the tiles go
// back. With the reduced motion of the system on, the tiles do not follow the finger.
// The gesture needs `GestureHandlerRootView` around the app.
// Since #678 the area is also one accessible element named `label`, with one accessibility action
// for each way: the action of a way gives that way to `onSwipe`, as a swipe would.
export function SwipeArea({
  ways,
  label,
  actionLabel,
  onSwipe,
  children,
  pull,
  cellSize,
}: SwipeAreaProps & {
  readonly pull: BoardPull;
  // The cell size of the board in play.
  readonly cellSize: number;
}) {
  const reduced = useReducedMotion();
  const angles = ways.map(({ angle }) => angle);
  const largest = cellSize * LARGEST_PULL_CELLS;
  const release = (dx: number, dy: number) => {
    const way = swipedWay(ways, dx, dy);
    if (way !== undefined) onSwipe(way);
  };
  const swipe = usePanGesture({
    testID: 'merge-swipe',
    onUpdate: (event) => {
      'worklet';
      if (reduced) return;
      const { x, y } = pullAlong(angles, event.translationX, event.translationY, largest);
      const turn = { duration: PULL_MS, easing: easeOut };
      pull.x.set(withTiming(x, turn));
      pull.y.set(withTiming(y, turn));
    },
    onDeactivate: (event) => {
      'worklet';
      const letGo = { duration: RELEASE_MS, easing: easeOut };
      pull.x.set(withTiming(0, letGo));
      pull.y.set(withTiming(0, letGo));
      if (!event.canceled) scheduleOnRN(release, event.translationX, event.translationY);
    },
  });
  return (
    <GestureDetector gesture={swipe}>
      <View
        testID="merge-swipe-area"
        accessible
        accessibilityLabel={label}
        accessibilityActions={ways.map((way) => ({ name: way.compass, label: actionLabel(way) }))}
        onAccessibilityAction={(event: AccessibilityActionEvent) => {
          const way = ways.find(({ compass }) => compass === event.nativeEvent.actionName);
          if (way !== undefined) onSwipe(way);
        }}
        style={styles.swipeArea}
      >
        {children}
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  // The swipe area takes the free height of the column, as the board area of the stage does
  // in the other games (#490). The board area grows inside it and centers the board.
  // Without the growth, the area has no height on the phone, and the board overflows
  // onto the score bar.
  swipeArea: {
    flex: 1,
    alignSelf: 'stretch',
  },
});
