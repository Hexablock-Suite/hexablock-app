import { useEffect, useState } from 'react';

import type { ResultPresenter, ResultViewModel } from '../../adapters/result-presenter';

// The view model of the victory screen and of the defeat screen of a game session (#180).
// The screen attaches as the view of `presenter` and detaches when it closes.
// `undefined` means no result: the game goes on.
// Since #293 a result waits `waitMs()` before it shows, so the sign never covers the last move of
// the board. A closed result goes at once.
export function useResult(
  presenter: ResultPresenter,
  waitMs: () => number = () => 0,
): ResultViewModel | undefined {
  const [model, setModel] = useState(() => presenter.viewModel());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    presenter.attach({
      show: (next) => {
        clearTimeout(timer);
        const wait = next === undefined ? 0 : waitMs();
        if (wait <= 0) setModel(next);
        else timer = setTimeout(() => setModel(next), wait);
      },
    });
    return () => {
      clearTimeout(timer);
      presenter.detach();
    };
  }, [presenter, waitMs]);
  return model;
}

// The end of the motion of the board (#293). `GameStage` gives `ends()` how long the board moves
// for each new answer, and `waitMs()` gives the time left until that motion ends.
export function useMotionEnd(): {
  readonly ends: (lengthMs: number) => void;
  readonly waitMs: () => number;
} {
  const [end] = useState(() => {
    let endsAt = 0;
    return {
      ends: (lengthMs: number) => {
        endsAt = Date.now() + lengthMs;
      },
      waitMs: () => Math.max(0, endsAt - Date.now()),
    };
  });
  return end;
}
