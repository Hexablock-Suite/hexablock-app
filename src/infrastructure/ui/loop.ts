import { useEffect } from 'react';
import {
  cancelAnimation,
  Easing,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { easeLoop, useMotion } from './motion';

// A value that loops from 0 to 1 for the living parts of the map and the signs (#679): it goes
// back and forth on a breath or a float, and starts again from 0 on a drift. With reduced motion
// on, it stays at `rest`, so the part stands still.
export function useLoop({
  periodMs,
  bounce = true,
  delayMs = 0,
  linear = false,
  rest = 0,
}: {
  readonly periodMs: number;
  readonly bounce?: boolean;
  readonly delayMs?: number;
  readonly linear?: boolean;
  readonly rest?: number;
}): SharedValue<number> {
  const motion = useMotion();
  const value = useSharedValue(rest);
  useEffect(() => {
    if (!motion) {
      value.value = rest;
      return undefined;
    }
    value.value = 0;
    const step = withTiming(1, {
      duration: bounce ? periodMs / 2 : periodMs,
      easing: linear ? Easing.linear : easeLoop,
    });
    value.value = withDelay(delayMs, withRepeat(step, -1, bounce));
    return () => cancelAnimation(value);
  }, [motion, periodMs, bounce, delayMs, linear, rest, value]);
  return value;
}
