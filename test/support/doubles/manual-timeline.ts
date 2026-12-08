import type { Later } from '../../../src/infrastructure/sound/audio-manager';

// A timeline that a test moves by hand (#699). `later` is the `Later` of `AudioManager`: it keeps
// each run with its due time, and `elapse()` runs the runs that fall due, in the order of their
// time. A cancelled run never runs.
export class ManualTimeline {
  private current = 0;
  private readonly waiting: { due: number; run: () => void; live: boolean }[] = [];

  // The time of the timeline, in milliseconds.
  now = (): number => this.current;

  readonly later: Later = (ms, run) => {
    const entry = { due: this.current + ms, run, live: true };
    this.waiting.push(entry);
    return () => {
      entry.live = false;
    };
  };

  // Moves the timeline forward by `ms` and runs each live run that falls due.
  elapse(ms: number): void {
    const end = this.current + ms;
    for (;;) {
      const next = this.waiting
        .filter((entry) => entry.live && entry.due <= end)
        .sort((a, b) => a.due - b.due)[0];
      if (next === undefined) break;
      next.live = false;
      this.current = Math.max(this.current, next.due);
      next.run();
    }
    this.current = end;
  }
}
