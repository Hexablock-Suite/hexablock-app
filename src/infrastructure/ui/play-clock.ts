import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import type { GameViewModel } from '../../adapters/game-presenter';

// The time between two ticks of the clock of the game screen.
const TICK_MS = 1_000;

// Whether the clock of the game screen runs for the view model `view` (#685): a timed game of the
// screen is in play, with no pause sign and no question about a saved game. The view model has
// `time` only for a timed game, and `pause` only while its game is in play, so the end of a game
// stops the clock too. The stage compares no time: the presenter gives both fields.
export function clockRunsFor(view: GameViewModel<unknown, unknown, unknown>): boolean {
  return (
    view.time !== undefined &&
    view.pause !== undefined &&
    view.pauseSign === undefined &&
    view.question === undefined
  );
}

// The clock of the game screen (#685): it calls `onTick` each second while `runs` is true, the
// screen has the focus and the app is in the foreground. So a pause, the end of the game, another
// screen on top and the app in the background stop it. It keeps no time: each tick asks the
// presenter, which asks the level clock of the root through `ReadPlayTime` (#175). Only layer 4
// reads the timers and the app state of the platform.
// The next tick waits one second after the read of the last one ends, so a slow read never has a
// second read on top of it. When the clock stops, as on an unmount, the waiting tick is cleared,
// and a read that is still running schedules nothing.
export function usePlayClock(onTick: () => Promise<void>, runs: boolean): void {
  const focused = useScreenFocus();
  const active = useAppInForeground();
  useEffect(() => {
    if (!runs || !focused || !active) return undefined;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const next = () => {
      timer = setTimeout(() => {
        void onTick().finally(() => {
          if (!stopped) next();
        });
      }, TICK_MS);
    };
    next();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [onTick, runs, focused, active]);
}

// Whether the screen has the focus of the navigation.
function useScreenFocus(): boolean {
  const [focused, setFocused] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  return focused;
}

// Whether the app is in the foreground. The web reports a hidden tab as the background, and iOS
// reports `inactive` while a system sheet covers the app. A state that is not known yet counts as
// the foreground, as the app starts there.
function useAppInForeground(): boolean {
  const [active, setActive] = useState(() => inForeground(AppState.currentState));
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      setActive(inForeground(state));
    });
    return () => subscription.remove();
  }, []);
  return active;
}

function inForeground(state: string | null | undefined): boolean {
  return state !== 'background' && state !== 'inactive';
}
