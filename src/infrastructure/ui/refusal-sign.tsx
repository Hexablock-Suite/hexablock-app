import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { easeBounce, easeIn, useMotion } from './motion';
import { display, duration, lineFor, palette, space } from './theme';
import { WoodSign } from './wood';

// The sign of a rejected move (#294): the failure text of the presenter, such as «Esa jugada no se
// puede hacer», on a small wood sign of the prototype over the foot of the board. It pops in, stays
// and leaves by itself, so the player needs no button. The board shakes at the same time
// (`useBoardMotion`), and the stage plays the sound `invalid`. With reduced motion on, the sign
// shows and leaves with no motion. The text comes from the catalog through the view model, and a
// screen reader reads it as it comes. It takes no press.

// The sign is on the screen this long, its entry and its exit included (Juan, 2026-12-06).
const SHOWN_MS = 1500;
// It pops in from this scale, with the bounce of the tokens, and leaves faster, sinking a little.
const ENTRY_SCALE = 0.6;
const EXIT_DROP = 12;

export function RefusalSign({ text }: { readonly text: string }) {
  const moving = useMotion();
  const [shown, setShown] = useState(true);
  const entry = useSharedValue(moving ? 0 : 1);
  const exit = useSharedValue(0);
  useEffect(() => {
    const timer = setTimeout(() => setShown(false), SHOWN_MS);
    if (moving) {
      entry.value = withTiming(1, { duration: duration.base, easing: easeBounce });
      exit.value = withDelay(
        SHOWN_MS - duration.fast,
        withTiming(1, { duration: duration.fast, easing: easeIn }),
      );
    }
    return () => clearTimeout(timer);
  }, [moving, entry, exit]);
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, entry.value / 0.5) * (1 - exit.value),
    transform: [
      { translateY: exit.value * EXIT_DROP },
      { scale: ENTRY_SCALE + (1 - ENTRY_SCALE) * entry.value },
    ],
  }));
  if (!shown) return null;
  return (
    <View pointerEvents="none" style={styles.layer}>
      <Animated.View style={style}>
        <WoodSign>
          <Text
            accessibilityRole="alert"
            accessibilityLiveRegion="assertive"
            testID="play-refusal"
            style={styles.text}
          >
            {text}
          </Text>
        </WoodSign>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  // The sign stands at the foot of the board area, in the middle, clear of Hexi on the left.
  layer: {
    position: 'absolute',
    left: 64,
    right: 64,
    bottom: space.xl,
    alignItems: 'center',
  },
  text: {
    color: palette.ink,
    ...display,
    fontSize: 16,
    lineHeight: lineFor(16),
    textAlign: 'center',
  },
});
