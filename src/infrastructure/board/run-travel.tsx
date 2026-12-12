import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import type { ScreenPoint } from '../../adapters/board/board-layout';
import { TRAVEL_MS } from './move-timing';

// The travel of the runs of a Hexa Sort cascade (#857): each run leaves its stack, crosses to the
// receiving stack and lands on it, and the stacks of the cascade keep their tiles until then. Layer 3
// gives the run of each `travel` step and the views that a step holds, so this file compares no
// boards and knows no rule. `board-motion.tsx` draws nothing of it with reduced motion on.
// Source: AI (Claude Code) wrote this file. It names no outside source.

// How long a view stays on its space, in milliseconds after the answer, with its drawing.
interface HeldDrawing {
  readonly untilMs: number;
  readonly drawing: ReactNode;
}

// One run that travels: its drawing on the receiving space, the step from there back to its place on
// top of its stack, how far below the drawing it lands, the start of its travel and the height of its
// arc, in points.
export interface TravelingRun {
  readonly drawing: ReactNode;
  readonly back: ScreenPoint;
  readonly rest: number;
  readonly startMs: number;
  readonly lift: number;
}

// The milliseconds since the answer, up to `lengthMs`. Every part of one cascade starts its clock in
// the same commit and reads its times from it, so a run lands in the frame where its stack takes it.
// The first frame already reads 0, so the board never shows the end of the move first. The caller
// gives a new key in each turn, so each turn has a new clock.
function useMoveClock(lengthMs: number): SharedValue<number> {
  const clock = useSharedValue(0);
  useEffect(() => {
    clock.value = withTiming(lengthMs, { duration: lengthMs, easing: Easing.linear });
  }, [clock, lengthMs]);
  return clock;
}

// The drawing of one space of a cascade: each held drawing until its time, in order, and then
// `children`, the end of the move.
export function HeldDrawings({
  lengthMs,
  held,
  children,
}: {
  readonly lengthMs: number;
  readonly held: readonly HeldDrawing[];
  readonly children: ReactNode;
}) {
  const clock = useMoveClock(lengthMs);
  return (
    <>
      {held.map(({ untilMs, drawing }, index) => (
        <Shown key={index} clock={clock} fromMs={held[index - 1]?.untilMs ?? 0} untilMs={untilMs}>
          {drawing}
        </Shown>
      ))}
      <Shown clock={clock} fromMs={held.at(-1)?.untilMs ?? 0} untilMs={Infinity}>
        {children}
      </Shown>
    </>
  );
}

// Its children, which show from `fromMs` until `untilMs` of the clock.
function Shown({
  clock,
  fromMs,
  untilMs,
  children,
}: {
  readonly clock: SharedValue<number>;
  readonly fromMs: number;
  readonly untilMs: number;
  readonly children: ReactNode;
}) {
  const style = useAnimatedStyle(() => ({
    opacity: clock.value >= fromMs && clock.value < untilMs ? 1 : 0,
  }));
  return <Animated.View style={[styles.fill, style]}>{children}</Animated.View>;
}

// The runs of a cascade over the board. They take no press, and the screen reader skips them.
export function TravelingRuns({
  lengthMs,
  runs,
}: {
  readonly lengthMs: number;
  readonly runs: readonly TravelingRun[];
}) {
  const clock = useMoveClock(lengthMs);
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={StyleSheet.absoluteFill}
    >
      {runs.map((run, index) => (
        <Traveler key={index} clock={clock} run={run} />
      ))}
    </View>
  );
}

// One run that travels in an arc. It shows only during its travel.
function Traveler({
  clock,
  run: { drawing, back, rest, startMs, lift },
}: {
  readonly clock: SharedValue<number>;
  readonly run: TravelingRun;
}) {
  const { x, y } = back;
  const style = useAnimatedStyle(() => {
    const part = (clock.value - startMs) / TRAVEL_MS;
    const travels = part >= 0 && part < 1;
    // A smooth start and a smooth end.
    const way = part * part * (3 - 2 * part);
    return {
      opacity: travels ? 1 : 0,
      transform: [
        { translateX: travels ? x * (1 - way) : 0 },
        { translateY: travels ? y * (1 - way) + rest * way - lift * 4 * way * (1 - way) : 0 },
      ],
    };
  });
  return <Animated.View style={[StyleSheet.absoluteFill, style]}>{drawing}</Animated.View>;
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
});
