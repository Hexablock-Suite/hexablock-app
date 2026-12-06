import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { ClipPath, Defs, Polygon, Rect } from 'react-native-svg';

import { easeBounce, useMotion } from './motion';
import { duration, palette } from './theme';

// The stars of the prototype (#679, Stars): a flat five-point star with a light upper part and
// a contact shade below it. A star is decoration: the part that shows it names the count.

// The ten points of a star `size` wide, from the top, as `x,y` pairs of a polygon.
function starPoints(size: number, dy = 0): string {
  const center = size / 2;
  const outer = size / 2 - 2;
  const inner = outer * 0.48;
  return Array.from({ length: 10 }, (_, at) => {
    const angle = -Math.PI / 2 + (at * Math.PI) / 5;
    const radius = at % 2 === 0 ? outer : inner;
    return `${center + radius * Math.cos(angle)},${center + radius * Math.sin(angle) + dy}`;
  }).join(' ');
}

// One star, earned (`on`) or still to earn.
export function Star({ on, size }: { readonly on: boolean; readonly size: number }) {
  const clip = `star-top-${size}`;
  return (
    <Svg
      width={size}
      height={size + 4}
      viewBox={`0 0 ${size} ${size + 4}`}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Defs>
        <ClipPath id={clip}>
          <Rect x={0} y={0} width={size} height={size * 0.42} />
        </ClipPath>
      </Defs>
      <Polygon points={starPoints(size, 3)} fill={palette.shade} strokeLinejoin="round" />
      <Polygon points={starPoints(size)} fill={on ? palette.starOn : palette.starOff} />
      <Polygon points={starPoints(size)} fill={palette.sheen} clipPath={`url(#${clip})`} />
    </Svg>
  );
}

// The gap between the pops of two earned stars (Motion of the prototype).
const POP_GAP_MS = 220;

// One star of a row that pops in after `delayMs` when `pop` holds: it grows from nothing and turns
// back from -30 degrees, with the bounce of the tokens.
function PoppingStar({
  on,
  size,
  delayMs,
  pop,
}: {
  readonly on: boolean;
  readonly size: number;
  readonly delayMs: number;
  readonly pop: boolean;
}) {
  const progress = useSharedValue(pop ? 0 : 1);
  useEffect(() => {
    if (!pop) return;
    progress.value = withDelay(
      delayMs,
      withTiming(1, { duration: duration.sign, easing: easeBounce }),
    );
  }, [pop, delayMs, progress]);
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: progress.value }, { rotate: `${(1 - progress.value) * -30}deg` }],
  }));
  return (
    <Animated.View style={style}>
      <Star on={on} size={size} />
    </Animated.View>
  );
}

// Three stars, the middle one larger and higher (#679, Stars of the prototype), with `count` of
// them earned. With `pop`, each earned star pops in 220 ms after the one before it; the stars still
// to earn do not move. With reduced motion on, every star shows at once.
export function StarRow({
  count,
  sizes = [28, 34, 28],
  pop = false,
}: {
  readonly count: number;
  readonly sizes?: readonly [number, number, number];
  readonly pop?: boolean;
}) {
  const motion = useMotion();
  return (
    <View
      style={styles.row}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {sizes.map((size, at) => (
        <View key={at} style={at === 1 ? styles.middle : undefined}>
          <PoppingStar
            on={at < count}
            size={size}
            delayMs={at * POP_GAP_MS}
            pop={pop && motion && at < count}
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  middle: {
    transform: [{ translateY: -8 }],
  },
});
