import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { useMotion } from './motion';
import { pieceColors } from './theme';

// The confetti of a victory and of a new record (#294, Effects of the team prototype): papers in
// the eight piece colors that fall over the whole screen, turning, and leave below it. It takes no
// press, and the screen reader skips it. With reduced motion on, it draws nothing.
// Source: AI (Claude Code) wrote the shower after `confetti(host, 80)` of the Effects of the team
// prototype. The record names no other outside source (docs/ai-usage-log.md, row of 2026-12-06,
// #294).

// The papers of one shower (`confetti(host, 80)` of the prototype) and their size.
const PAPERS = 80;
const PAPER_WIDTH = 9;
const PAPER_HEIGHT = 14;
// A paper starts above the screen and ends below it, after a drift of up to half this far.
const START_ABOVE = 20;
const END_BELOW = 40;
const DRIFT = 120;
// A paper falls in this time, plus up to `FALL_SLOWER_MS`, after a wait of up to `WAIT_MS`, and
// turns one full turn plus up to two more.
const FALL_MS = 1600;
const FALL_SLOWER_MS = 1200;
const WAIT_MS = 500;
const TURN_DEG = 360;
const TURN_MORE_DEG = 720;
// The curve of the fall of the prototype.
const fallCurve = Easing.bezier(0.3, 0.6, 0.6, 1);
const COLORS = Object.values(pieceColors);

export function Confetti() {
  const moving = useMotion();
  const { width, height } = useWindowDimensions();
  if (!moving) return null;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={StyleSheet.absoluteFill}
    >
      {Array.from({ length: PAPERS }, (_, index) => (
        <Paper
          key={index}
          color={COLORS[index % COLORS.length] ?? pieceColors.red}
          width={width}
          height={height}
        />
      ))}
    </View>
  );
}

// One paper, which draws its place, drift, turn, time and wait once.
function Paper({
  color,
  width,
  height,
}: {
  readonly color: string;
  readonly width: number;
  readonly height: number;
}) {
  const [fall] = useState(() => ({
    left: Math.random() * width,
    drift: (Math.random() - 0.5) * DRIFT,
    turn: TURN_DEG + Math.random() * TURN_MORE_DEG,
    ms: FALL_MS + Math.random() * FALL_SLOWER_MS,
    waitMs: Math.random() * WAIT_MS,
  }));
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withDelay(
      fall.waitMs,
      withTiming(1, { duration: fall.ms, easing: fallCurve }),
    );
  }, [progress, fall.waitMs, fall.ms]);
  const drop = height + START_ABOVE + END_BELOW;
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: fall.drift * progress.value },
      { translateY: drop * progress.value },
      { rotate: `${fall.turn * progress.value}deg` },
    ],
  }));
  return (
    <Animated.View
      style={[styles.paper, { left: fall.left, top: -START_ABOVE, backgroundColor: color }, style]}
    />
  );
}

const styles = StyleSheet.create({
  paper: {
    position: 'absolute',
    width: PAPER_WIDTH,
    height: PAPER_HEIGHT,
    borderRadius: 2,
  },
});
