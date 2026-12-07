import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { useMotion } from './motion';
import { OutlinedText } from './outlined-text';
import { display, palette } from './theme';

// The combo of a move and the shake of the screen (#294, Effects of the team prototype).
// The combo text of #189 pops in turning, holds and leaves by itself, as the sticker of the
// prototype: large sun-yellow letters with a wood outline and a wood shadow, over the middle of the
// board. The shake moves the whole screen for a moment when the view model says so, from a combo of
// 3 lines or more. With reduced motion on, the text shows still until the next answer, as before
// #294, and nothing shakes.

// The sticker lives this long (`combo()` of the prototype), and its size and outline follow it.
const COMBO_MS = 1150;
const COMBO_SIZE = 54;
const COMBO_OUTLINE = 5;
const COMBO_SHADOW = 7;
// The shake of the screen: the keyframes of `shake(host, 5)` of the prototype, in 320 ms. The
// screen goes left and right and dips half as far on every other keyframe.
const SHAKE_PX = 5;
const SHAKE_MS = 320;
const SHAKE_AT = [0, 0.2, 0.4, 0.6, 0.8, 1];
const SHAKE_X = [0, -1, 1, -1, 1, 0].map((side) => side * SHAKE_PX);
const SHAKE_Y = [0, 1, 0, 1, 0, 0].map((dip) => (dip * SHAKE_PX) / 2);

// The combo sticker of the move of the turn `turn`, with the text `text`. It takes no press.
export function ComboSticker({ turn, text }: { readonly turn: number; readonly text: string }) {
  const moving = useMotion();
  const progress = useSharedValue(moving ? 0 : 0.5);
  useEffect(() => {
    cancelAnimation(progress);
    if (!moving) {
      progress.value = 0.5;
      return;
    }
    progress.value = 0;
    progress.value = withTiming(1, { duration: COMBO_MS });
  }, [turn, moving, progress]);
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.3, 0.75, 1], [0, 1, 1, 0]),
    transform: [
      { translateY: interpolate(progress.value, [0, 0.75, 1], [0, 0, -0.2 * COMBO_SIZE]) },
      { scale: interpolate(progress.value, [0, 0.3, 0.75, 1], [0.2, 1.18, 1, 1]) },
      { rotate: `${interpolate(progress.value, [0, 0.3, 0.75, 1], [-12, 4, -3, -3])}deg` },
    ],
  }));
  return (
    <View pointerEvents="none" style={styles.layer}>
      <Animated.View accessibilityLiveRegion="polite" testID="play-message" style={style}>
        <View style={styles.shadow}>
          <OutlinedText
            text={text}
            style={[styles.text, styles.shadowText]}
            outline={palette.woodDark}
            width={COMBO_OUTLINE}
          />
        </View>
        <OutlinedText
          text={text}
          style={styles.text}
          outline={palette.woodDark}
          width={COMBO_OUTLINE}
        />
      </Animated.View>
    </View>
  );
}

// The screen of the game, which shakes in the turn `turn` when `shake` is true.
export function ShakingScreen({
  turn,
  shake,
  children,
}: {
  readonly turn: number;
  readonly shake: boolean;
  readonly children: ReactNode;
}) {
  const moving = useMotion();
  const progress = useSharedValue(1);
  useEffect(() => {
    cancelAnimation(progress);
    progress.value = 1;
    if (!moving || !shake) return;
    progress.value = 0;
    progress.value = withTiming(1, { duration: SHAKE_MS });
  }, [turn, shake, moving, progress]);
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: interpolate(progress.value, SHAKE_AT, SHAKE_X) },
      { translateY: interpolate(progress.value, SHAKE_AT, SHAKE_Y) },
    ],
  }));
  return <Animated.View style={[styles.fill, style]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  // The sticker stands over the middle of the board area, at 42 % of the screen in the prototype.
  layer: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '42%',
    alignItems: 'center',
  },
  text: {
    color: palette.sun,
    ...display,
    fontSize: COMBO_SIZE,
    lineHeight: COMBO_SIZE * 1.42,
    textAlign: 'center',
  },
  shadow: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: COMBO_SHADOW,
  },
  shadowText: {
    color: palette.woodDark,
  },
  fill: {
    flex: 1,
  },
});
