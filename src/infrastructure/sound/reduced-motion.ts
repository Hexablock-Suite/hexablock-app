import { AccessibilityInfo } from 'react-native';

// The reduced-motion setting of the system, for the sound of a move (#293). With it on, the board
// shows the end of each move with no motion, so `AudioManager` plays each sound at once.
export interface ReducedMotion {
  isOn(): boolean;
}

// Reads the setting from `AccessibilityInfo` and follows each change, on the phone and on the web.
// It reads off until the first answer comes. It lives as long as the app, so it never stops
// listening.
export class SystemReducedMotion implements ReducedMotion {
  private on = false;

  constructor() {
    AccessibilityInfo.isReduceMotionEnabled()
      .then((on) => {
        this.on = on;
      })
      .catch(() => {
        // A platform with no setting keeps the motion on.
      });
    AccessibilityInfo.addEventListener('reduceMotionChanged', (on) => {
      this.on = on;
    });
  }

  isOn(): boolean {
    return this.on;
  }
}
