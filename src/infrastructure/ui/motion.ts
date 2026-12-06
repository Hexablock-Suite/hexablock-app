import { Easing, useReducedMotion } from 'react-native-reanimated';

import { curve } from './theme';

// The motion of the new parts of #679: the easing functions of the motion tokens and the switch
// of the reduced motion of the system. With reduced motion on, nothing of these parts moves and
// every value shows at once. Only the parts that move import this file, so a test of the
// composition root loads no animation library.

// What enters bounces, what leaves speeds up, and a slow change eases out (tokens of the
// prototype).
export const easeBounce = Easing.bezier(...curve.bounce);
export const easeOut = Easing.bezier(...curve.out);
export const easeIn = Easing.bezier(...curve.in);
// A loop that breathes or floats eases in and out on both ends.
export const easeLoop = Easing.inOut(Easing.ease);

// Whether the new parts may move: false when the reduced motion of the system is on.
export function useMotion(): boolean {
  return !useReducedMotion();
}
