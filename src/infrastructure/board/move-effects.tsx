import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Polygon } from 'react-native-svg';

import type { ScreenPoint } from '../../adapters/board/board-layout';
import type { AnimationStep } from '../../adapters/state-mapper';
import { numberText } from '../../adapters/number-text';
import { easeOut } from '../ui/motion';
import { OutlinedText } from '../ui/outlined-text';
import { display, palette, pieceColors } from '../ui/theme';
import { startsOf, WAVE_GAP_MS } from './move-timing';

// The score effects of a move on the board (#294, Effects of the team prototype): the pieces that
// jump from each cleared space in the color of its stone, in the wave of the clear, and the «+N»
// that floats up from the spaces that scored. Layer 3 gives the steps of the move and its points,
// which come from the events and the answer of the move, so this file compares no boards and
// computes no score. With reduced motion on, it draws nothing: the score shows at once.
// Source: AI (Claude Code) wrote the flight of the pieces, the choice of the spaces that scored and
// the «+N», after the Effects of the team prototype (`burst()`, `FX_COLORS`). The record names no
// other outside source (docs/ai-usage-log.md, row of 2026-12-06, #294).

// The pieces of one cleared space (`burst(host, x, y, color, 7)` of the prototype).
const BITS_PER_SPACE = 7;
// The colors of the pieces of a space whose stone color is unknown, in turn (`FX_COLORS`).
const FX_COLORS = Object.values(pieceColors);
// A piece flies this far, plus up to `BIT_REACH` more, and falls `BIT_FALL` lower.
const BIT_DISTANCE = 30;
const BIT_REACH = 50;
const BIT_FALL = 24;
// A piece is this wide, plus up to `BIT_GROWTH` more, and turns this far as it flies.
const BIT_SIZE = 6;
const BIT_GROWTH = 8;
const BIT_TURN_DEG = 220;
const BIT_END_SCALE = 0.4;
// A piece flies this long, plus up to `BIT_SLOWER_MS` more.
const BIT_MS = 560;
const BIT_SLOWER_MS = 300;
// The «+N» rises for this long, by this share of its height at the peak and at its end.
const FLOAT_MS = 900;
const FLOAT_SIZE = 26;
const FLOAT_PEAK_RISE = 0.4 * FLOAT_SIZE;
const FLOAT_END_RISE = 1.7 * FLOAT_SIZE;
// The wood outline of the «+N» (`-webkit-text-stroke: 6px` in the prototype, half on each side).
const OUTLINE = 3;

export interface MoveEffectsProps<TCoord> {
  // The turn of the animation: each new turn starts its effects again.
  readonly turn: number;
  readonly steps: readonly AnimationStep<TCoord>[];
  // The points of the move, when it scored.
  readonly points?: number;
  // The center of a space on the board, in the box of the board.
  readonly spotOf: (at: TCoord) => ScreenPoint;
  // The color of the stone that stood on a space before the move, when the board knows it.
  readonly colorOf: (at: TCoord) => string | undefined;
}

// The effects of one move over the board. It takes no press, and the screen reader skips it.
export function MoveEffects<TCoord>({
  turn,
  steps,
  points,
  spotOf,
  colorOf,
}: MoveEffectsProps<TCoord>) {
  const starts = startsOf(steps);
  const bursts = steps.flatMap((step, index) =>
    step.kind === 'wave'
      ? step.spaces.map((at, order) => ({
          at: spotOf(at),
          color: colorOf(at),
          delayMs: (starts[index] ?? 0) + order * WAVE_GAP_MS,
        }))
      : [],
  );
  const scored = points === undefined ? undefined : scoredSpaces(steps, starts);
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={StyleSheet.absoluteFill}
    >
      {bursts.flatMap(({ at, color, delayMs }, space) =>
        Array.from({ length: BITS_PER_SPACE }, (_, bit) => (
          <Bit
            key={`${turn}:${space}:${bit}`}
            at={at}
            color={color ?? FX_COLORS[bit % FX_COLORS.length]}
            delayMs={delayMs}
          />
        )),
      )}
      {points === undefined || scored === undefined || scored.spaces.length === 0 ? null : (
        <FloatingPoints
          key={turn}
          at={middleOf(scored.spaces.map(spotOf))}
          points={points}
          delayMs={scored.startMs}
        />
      )}
    </View>
  );
}

// The spaces that scored and the time their step starts: the placed piece, as in Hexa Lines, or
// else the merged tiles of Hexa Merge, or else the cleared spaces.
function scoredSpaces<TCoord>(
  steps: readonly AnimationStep<TCoord>[],
  starts: readonly number[],
): { readonly spaces: readonly TCoord[]; readonly startMs: number } | undefined {
  for (const kind of ['snap', 'bump', 'wave'] as const) {
    const index = steps.findIndex((step) => step.kind === kind);
    const step = steps[index];
    if (step !== undefined && 'spaces' in step && step.spaces.length > 0) {
      return { spaces: step.spaces, startMs: starts[index] ?? 0 };
    }
  }
  return undefined;
}

// The middle of `points`.
function middleOf(points: readonly ScreenPoint[]): ScreenPoint {
  const sum = points.reduce((total, point) => ({ x: total.x + point.x, y: total.y + point.y }), {
    x: 0,
    y: 0,
  });
  return { x: sum.x / points.length, y: sum.y / points.length };
}

// One hexagonal piece that jumps from `at` and falls, turning and fading, after `delayMs`.
// Each piece draws its own direction, distance, size and duration once.
function Bit({
  at,
  color,
  delayMs,
}: {
  readonly at: ScreenPoint;
  readonly color: string;
  readonly delayMs: number;
}) {
  const [flight] = useState(() => {
    const angle = Math.random() * 2 * Math.PI;
    const distance = BIT_DISTANCE + Math.random() * BIT_REACH;
    return {
      x: Math.cos(angle) * distance,
      y: Math.sin(angle) * distance + BIT_FALL,
      size: BIT_SIZE + Math.random() * BIT_GROWTH,
      ms: BIT_MS + Math.random() * BIT_SLOWER_MS,
    };
  });
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withDelay(delayMs, withTiming(1, { duration: flight.ms, easing: easeOut }));
  }, [progress, delayMs, flight.ms]);
  const style = useAnimatedStyle(() => ({
    opacity: progress.value === 0 ? 0 : 1 - progress.value,
    transform: [
      { translateX: flight.x * progress.value },
      { translateY: flight.y * progress.value },
      { rotate: `${BIT_TURN_DEG * progress.value}deg` },
      { scale: 1 - (1 - BIT_END_SCALE) * progress.value },
    ],
  }));
  const half = flight.size / 2;
  return (
    <Animated.View
      style={[
        styles.bit,
        { left: at.x - half, top: at.y - half, width: flight.size, height: flight.size },
        style,
      ]}
    >
      <Svg width={flight.size} height={flight.size} viewBox="0 0 2 2">
        <Polygon points="1,0 2,0.5 2,1.5 1,2 0,1.5 0,0.5" fill={color} />
      </Svg>
    </Animated.View>
  );
}

// The «+N» of a move: white figures with a wood outline that grow in, rise and fade out from `at`.
function FloatingPoints({
  at,
  points,
  delayMs,
}: {
  readonly at: ScreenPoint;
  readonly points: number;
  readonly delayMs: number;
}) {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withDelay(delayMs, withTiming(1, { duration: FLOAT_MS, easing: easeOut }));
  }, [progress, delayMs]);
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.25, 1], [0, 1, 0]),
    transform: [
      {
        translateY: interpolate(
          progress.value,
          [0, 0.25, 1],
          [0, -FLOAT_PEAK_RISE, -FLOAT_END_RISE],
        ),
      },
      { scale: interpolate(progress.value, [0, 0.25, 1], [0.6, 1.1, 1]) },
    ],
  }));
  const text = `+${numberText(points)}`;
  return (
    <Animated.View style={[styles.float, { left: at.x, top: at.y - FLOAT_SIZE / 2 }, style]}>
      <OutlinedText
        text={text}
        style={styles.floatText}
        outline={palette.woodDark}
        width={OUTLINE}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bit: {
    position: 'absolute',
  },
  // The box of the «+N» is wide enough for any score and centered on its point.
  float: {
    position: 'absolute',
    width: 200,
    marginLeft: -100,
    alignItems: 'center',
  },
  floatText: {
    color: palette.white,
    ...display,
    fontSize: FLOAT_SIZE,
    lineHeight: FLOAT_SIZE * 1.42,
  },
});
