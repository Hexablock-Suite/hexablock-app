import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import type { CellShape } from '../../adapters/board/board-layout';
import { FigureOutline } from './figure-stone';
import { useLoop } from './loop';
import { useMotion } from './motion';
import { palette, pieceColors } from './theme';

// The pieces that fall and turn slowly behind the logo of the home screen (#679, Logo of the
// prototype), in the colors of the pieces and in the shape of the chosen figure. They are
// decoration, and with reduced motion on they do not show at all, as in the prototype.
const COLORS = [
  pieceColors.red,
  pieceColors.orange,
  palette.sun,
  pieceColors.green,
  pieceColors.teal,
  pieceColors.blue,
  pieceColors.purple,
  pieceColors.pink,
];
const COUNT = 14;

export function FallingTiles({ shapeOf }: { readonly shapeOf: (size: number) => CellShape }) {
  const motion = useMotion();
  const { width, height } = useWindowDimensions();
  if (!motion) return null;
  return (
    <View
      style={styles.field}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {Array.from({ length: COUNT }, (_, at) => (
        <Tile
          key={at}
          shape={shapeOf(30 + ((at * 5) % 18))}
          color={COLORS[at % COLORS.length]}
          left={(((at * 7.3) % 96) / 100) * width}
          fall={height + 80}
          periodMs={5000 + ((at * 1700) % 4000)}
          delayMs={at * 900}
        />
      ))}
    </View>
  );
}

// One falling piece: it falls from above the screen to below it and turns by 240 degrees.
function Tile({
  shape,
  color,
  left,
  fall,
  periodMs,
  delayMs,
}: {
  readonly shape: CellShape;
  readonly color: string;
  readonly left: number;
  readonly fall: number;
  readonly periodMs: number;
  readonly delayMs: number;
}) {
  const drop = useLoop({ periodMs, delayMs, bounce: false, linear: true });
  const falling = useAnimatedStyle(() => ({
    opacity: drop.value === 0 ? 0 : 1,
    transform: [{ translateY: fall * drop.value }, { rotate: `${240 * drop.value}deg` }],
  }));
  return (
    <Animated.View style={[styles.tile, { left }, falling]}>
      <FigureOutline
        shape={shape}
        layers={[
          { scale: 1, fill: palette.shade, drop: 2 },
          { scale: 1, fill: color },
          { scale: 0.6, fill: palette.sheen, drop: -shape.height * 0.12 },
        ]}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // The field clips the pieces, so a piece near a side never makes the page wider (#331).
  field: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
  },
  tile: {
    position: 'absolute',
    top: -40,
  },
});
