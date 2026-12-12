import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

// The reduced-motion setting of the system (#714). This file is the one place of the app that
// reads it. It imports only React Native, so the controls of the composition root load no
// animation library. `ui/motion.ts`, which loads Reanimated anyway, keeps the hook of that library.
export interface ReducedMotion {
  isOn(): boolean;
}

// Reads the setting from `AccessibilityInfo` and follows each change, on the phone and on the web.
// It reads off until the first answer comes. `stop()` ends the listening, so a part that lives
// shorter than the app leaves no listener behind.
export class SystemReducedMotion implements ReducedMotion {
  private on = false;
  private live = true;
  private readonly followers: ((on: boolean) => void)[] = [];
  private readonly subscription: { remove(): void };

  constructor() {
    AccessibilityInfo.isReduceMotionEnabled()
      .then((on) => this.answer(on))
      .catch(() => {
        // A platform with no setting keeps the motion on.
      });
    this.subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (on) =>
      this.answer(on),
    );
  }

  isOn(): boolean {
    return this.on;
  }

  // Calls `follower` with each answer of the system, the first one and each change.
  follow(follower: (on: boolean) => void): void {
    this.followers.push(follower);
  }

  // Ends the listening. A late answer changes nothing.
  stop(): void {
    this.live = false;
    this.followers.length = 0;
    this.subscription.remove();
  }

  private answer(on: boolean): void {
    if (!this.live) return;
    this.on = on;
    for (const follower of this.followers) follower(on);
  }
}

// Whether the reduced-motion setting of the system is on. It follows a later change.
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const motion = new SystemReducedMotion();
    motion.follow(setReduced);
    return () => motion.stop();
  }, []);
  return reduced;
}
