import { useEffect, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import type { BoardLayout } from '../../adapters/board/board-layout';
import type { BoardAnimation } from '../../adapters/state-mapper';
import { palette } from '../ui/theme';
import type { BoardMotion } from './board-view';

// The motion of the board of the game screen (#293). Layer 3 gives the steps of a move, what moves
// and in which order, and this file chooses the motion and its timing. A new turn of the animation
// ends the running motion at once: each value goes back to its rest, the end of the move, and only
// then the steps of the new turn start. With reduced motion on, nothing starts, so the board shows
// the end of each move with no motion. Since #291 a red preview of a drag shakes as a rejected move
// does, and with reduced motion on it shows its color with no shake. Only the game stage loads this
// file, so the tray previews
// of the move controls and the tests of the composition root load no animation library.

// The time of the snap of a placed piece. The wave of the cleared spaces starts after it.
const SNAP_MS = 180;
// The gap between two cleared spaces of the wave, in the order of the list of the step.
const WAVE_GAP_MS = 40;
// The flash of one cleared space: it grows in and fades out.
const FLASH_IN_MS = 90;
const FLASH_OUT_MS = 220;
// The shake of a rejected move: the offsets of the board, each one after `SHAKE_STEP_MS`.
const SHAKE_OFFSETS = [-8, 8, -6, 6, -3, 0];
const SHAKE_STEP_MS = 45;

// The motion of one space in one turn: a snap of a placed piece, or a flash of a cleared space
// after `delayMs`. A space can have both, when the placed piece filled a line.
interface SpaceMotion {
  readonly snap: boolean;
  readonly flashDelayMs?: number;
}

// The motion of each space of `animation`, by the key that `keyOf` gives to a coordinate.
// The steps keep their order: the wave of a step starts after the snap of the steps before it.
function spaceMotionsOf<TCoord>(
  animation: BoardAnimation<TCoord> | undefined,
  keyOf: (at: TCoord) => string,
): ReadonlyMap<string, SpaceMotion> {
  const motions = new Map<string, SpaceMotion>();
  let start = 0;
  for (const step of animation?.steps ?? []) {
    if (step.kind === 'snap') {
      for (const at of step.spaces) {
        motions.set(keyOf(at), { ...motions.get(keyOf(at)), snap: true });
      }
      start = SNAP_MS;
    } else if (step.kind === 'wave') {
      step.spaces.forEach((at, index) => {
        const motion = motions.get(keyOf(at));
        motions.set(keyOf(at), {
          snap: motion?.snap ?? false,
          flashDelayMs: start + index * WAVE_GAP_MS,
        });
      });
    }
  }
  return motions;
}

// The motion of a board of the layout `layout` for `animation`, the animation of the last answer.
// It reads the reduced-motion setting of the system.
export function useBoardMotion<TCoord>(
  animation: BoardAnimation<TCoord> | undefined,
  layout: BoardLayout<TCoord>,
): BoardMotion<TCoord> {
  const reduced = useReducedMotion();
  const turn = animation?.turn ?? 0;
  const keyOf = (at: TCoord) => {
    const center = layout.centerOf(at);
    return `${center.x},${center.y}`;
  };
  const motions = spaceMotionsOf(animation, keyOf);
  return {
    board: (children) => (
      <ShakingBoard turn={turn} shake={shakes(animation)} reduced={reduced}>
        {children}
      </ShakingBoard>
    ),
    space: (at, size, children) => (
      <MovingSpace turn={turn} motion={motions.get(keyOf(at))} reduced={reduced} size={size}>
        {children}
      </MovingSpace>
    ),
    preview: (previewTurn, fits, children) => (
      <ShakingBoard turn={previewTurn} shake={!fits} reduced={reduced}>
        {children}
      </ShakingBoard>
    ),
  };
}

// Whether `animation` shakes the board.
function shakes<TCoord>(animation: BoardAnimation<TCoord> | undefined): boolean {
  return animation?.steps.some((step) => step.kind === 'shake') ?? false;
}

// The board that shakes in the turn `turn` when `shake` is true.
function ShakingBoard({
  turn,
  shake,
  reduced,
  children,
}: {
  readonly turn: number;
  readonly shake: boolean;
  readonly reduced: boolean;
  readonly children: ReactNode;
}) {
  const offset = useSharedValue(0);
  useEffect(() => {
    cancelAnimation(offset);
    offset.value = 0;
    if (reduced || !shake) return;
    offset.value = withSequence(
      ...SHAKE_OFFSETS.map((x) => withTiming(x, { duration: SHAKE_STEP_MS })),
    );
  }, [turn, shake, reduced, offset]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: offset.value }],
  }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

// One space of the board with its motion in the turn `turn`. `size` is the side of its box.
function MovingSpace({
  turn,
  motion,
  reduced,
  size,
  children,
}: {
  readonly turn: number;
  readonly motion: SpaceMotion | undefined;
  readonly reduced: boolean;
  readonly size: number;
  readonly children: ReactNode;
}) {
  const scale = useSharedValue(1);
  const flash = useSharedValue(0);
  const snap = motion?.snap ?? false;
  const flashDelayMs = motion?.flashDelayMs;
  useEffect(() => {
    cancelAnimation(scale);
    cancelAnimation(flash);
    scale.value = 1;
    flash.value = 0;
    if (reduced) return;
    if (snap) {
      scale.value = 0.6;
      scale.value = withTiming(1, {
        duration: SNAP_MS,
        easing: Easing.out(Easing.back(2)),
      });
    }
    if (flashDelayMs !== undefined) {
      flash.value = withDelay(
        flashDelayMs,
        withSequence(
          withTiming(1, { duration: FLASH_IN_MS }),
          withTiming(0, { duration: FLASH_OUT_MS }),
        ),
      );
    }
  }, [turn, snap, flashDelayMs, reduced, scale, flash]);
  const stone = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));
  const glow = useAnimatedStyle(() => ({
    opacity: flash.value,
    transform: [{ scale: 0.7 + 0.5 * flash.value }],
  }));
  return (
    <>
      <Animated.View style={[styles.fill, stone]}>{children}</Animated.View>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.glow,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            left: 0,
            top: 0,
          },
          glow,
        ]}
      />
    </>
  );
}

const styles = StyleSheet.create({
  fill: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glow: {
    position: 'absolute',
    backgroundColor: palette.white,
  },
});
