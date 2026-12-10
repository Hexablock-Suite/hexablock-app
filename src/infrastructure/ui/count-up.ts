import { useEffect, useRef, useState } from 'react';

import { useMotion } from './motion';
import { duration } from './theme';

// Source: AI (Claude Code) wrote `useCountUp()` and `useCountTo()` after the Motion tokens and
// `countTo` of the team prototype. The easing is a cubic ease-out. The record names no other
// outside source (docs/ai-usage-log.md, rows of 2026-12-05, #679, and of 2026-12-06, #294).

// The wait before the final score starts to count, after the sign has started to fall.
const START_MS = 300;

// The final score of the result sign as it counts up from 0 to `target` in the slow duration of
// the tokens, easing out (#679, Motion of the prototype). With reduced motion on, it gives `target`
// at once. Only layer 4 counts: the presenter gives the final number.
export function useCountUp(target: number): number {
  const motion = useMotion();
  const [shown, setShown] = useState(motion ? 0 : target);
  useEffect(() => {
    if (!motion) {
      setShown(target);
      return undefined;
    }
    let frame = 0;
    let start: number | undefined;
    const tick = (now: number) => {
      start ??= now + START_MS;
      const share = Math.min(1, Math.max(0, (now - start) / duration.slow));
      setShown(Math.round(target * (1 - (1 - share) ** 3)));
      if (share < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [motion, target]);
  return shown;
}

// The time that the score of the score sign takes to count to a new value (`countTo` of the
// prototype, #294).
const COUNT_TO_MS = 420;

// The score of the score sign of the game as it counts up from the value it shows to `target`,
// easing out, after each move that scores (#294, GameScreen of the prototype). A lower value, as
// after an undo or a new game, shows at once, and so does every value with reduced motion on.
export function useCountTo(target: number): number {
  const motion = useMotion();
  const [shown, setShown] = useState(target);
  const current = useRef(target);
  useEffect(() => {
    const from = current.current;
    if (!motion || target <= from) {
      current.current = target;
      setShown(target);
      return undefined;
    }
    let frame = 0;
    let start: number | undefined;
    const tick = (now: number) => {
      start ??= now;
      const share = Math.min(1, (now - start) / COUNT_TO_MS);
      current.current = Math.round(from + (target - from) * (1 - (1 - share) ** 3));
      setShown(current.current);
      if (share < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [motion, target]);
  return shown;
}
