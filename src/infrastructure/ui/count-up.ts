import { useEffect, useState } from 'react';

import { useMotion } from './motion';
import { duration } from './theme';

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
