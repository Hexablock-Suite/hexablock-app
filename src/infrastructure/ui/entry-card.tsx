import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { easeBounce, easeIn, easeOut, useMotion } from './motion';
import { display, duration, lineFor, palette, space } from './theme';

// What the entry card shows (#295): the verb and the line of the game from the text catalog,
// on the light color of its world.
export interface EntryCardModel {
  readonly verb: string;
  readonly line: string;
  readonly background: string;
}

// How long the card stays when the player does not touch it, as in the team prototype.
const READ_MS = 1100;
// The line enters this long after the verb (Instruction of the prototype).
const LINE_DELAY_MS = 260;
const VERB_SIZE = 38;
const LINE_SIZE = 15;

// The entry card of a game (#295, Instruction of the team prototype): the whole screen in the color
// of the world, a big verb that slides in from the left with a bounce and a short line in capitals
// that rises 260 ms later. It stays 1.1 s after `waitMs`, the time that the curtain still takes to
// uncover the screen, or until the player touches the screen. Then it fades out, takes no more
// presses while it fades, and calls `onDone`. With reduced motion on, nothing moves, and the card
// goes at once. It is a part of the screen with no rule: it reads no clock of the game, so the time
// of a level, which starts with the first move, does not count it.
export function EntryCard({
  model,
  waitMs,
  onDone,
}: {
  readonly model: EntryCardModel;
  readonly waitMs: number;
  readonly onDone: () => void;
}) {
  const motion = useMotion();
  const { width } = useWindowDimensions();
  const [leaving, setLeaving] = useState(false);
  // The card reads its wait once, when it opens.
  const [wait] = useState(waitMs);
  const closed = useRef(false);
  const verb = useSharedValue(motion ? 0 : 1);
  const line = useSharedValue(motion ? 0 : 1);
  const shown = useSharedValue(1);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  // The first touch or the end of the wait closes the card, once. `onDone` stays the same for the
  // life of the card, so the wait starts once.
  const close = useCallback(() => {
    if (closed.current) return;
    closed.current = true;
    setLeaving(true);
    if (!motion) {
      onDone();
      return;
    }
    shown.value = withTiming(0, { duration: duration.base, easing: easeIn });
    timers.current.push(setTimeout(onDone, duration.base));
  }, [motion, shown, onDone]);
  useEffect(() => {
    if (motion) {
      verb.value = withTiming(1, { duration: duration.sign, easing: easeBounce });
      line.value = withDelay(
        LINE_DELAY_MS,
        withTiming(1, { duration: duration.base, easing: easeOut }),
      );
    }
    const pending = timers.current;
    pending.push(setTimeout(close, READ_MS + wait));
    return () => pending.forEach(clearTimeout);
  }, [motion, verb, line, wait, close]);
  const cardStyle = useAnimatedStyle(() => ({ opacity: shown.value }));
  const verbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -1.2 * width * (1 - verb.value) }],
  }));
  const lineStyle = useAnimatedStyle(() => ({
    opacity: line.value,
    transform: [{ translateY: 10 * (1 - line.value) }],
  }));
  return (
    <Animated.View
      style={[styles.card, { backgroundColor: model.background }, cardStyle]}
      pointerEvents={leaving ? 'none' : 'auto'}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${model.verb} ${model.line}`}
        accessibilityLiveRegion="polite"
        // The touch closes the card as it starts, as in the prototype. On the web a press shorter
        // than the press delay of the Pressable calls `onPressIn` only with an `onPress`, so the
        // release closes the card too. `close` runs once.
        onPressIn={close}
        onPress={close}
        style={styles.press}
      >
        <Animated.View style={verbStyle}>
          <Text style={styles.verb}>{model.verb}</Text>
        </Animated.View>
        <Animated.View style={lineStyle}>
          <Text style={styles.line}>{model.line}</Text>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
  },
  press: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.lg,
    paddingVertical: space.xl,
  },
  verb: {
    color: palette.ink,
    ...display,
    fontSize: VERB_SIZE,
    lineHeight: lineFor(VERB_SIZE),
    textAlign: 'center',
  },
  line: {
    marginTop: space.sm,
    color: palette.ink,
    ...display,
    fontSize: LINE_SIZE,
    lineHeight: lineFor(LINE_SIZE),
    letterSpacing: LINE_SIZE * 0.06,
    textAlign: 'center',
    textTransform: 'uppercase',
  },
});
