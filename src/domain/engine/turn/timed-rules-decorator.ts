import type { LevelTimer } from './level-timer';
import type { Resolution } from './resolution';
import type { IGameRules, SpaceOf } from './rules';

// Decorator (statement §3.3, classes.md decision 19, D14): it times a game around any rules.
// `GameEngine` calls only `playTurn()`, and `BaseGameRules.playTurn()` calls its own `evaluate()`.
// So this class reads the outcome of the whole turn in `playTurn()`.
// It wraps the four members of `IGameRules` (issue #413). `validMoves()`, `accepts()` and
// `spacesClearedBy()` only pass to the inner rules, because a question does not move the clock
// (#291, #825).
// A rejected move starts nothing and stops nothing.
// The scoring runs after this class. When it throws, `GameEngine` gives the timer
// its readings of before the turn back (issue #866).
// The decorator hands out no timer. `GameFactory` gives the same timer to the root,
// and the root reads the time of play from it (classes.md decision 27, issue #234).
export class TimedRulesDecorator<TMove, TState> implements IGameRules<TMove, TState> {
  constructor(
    private readonly inner: IGameRules<TMove, TState>,
    private readonly timer: LevelTimer,
  ) {}

  validMoves(state: TState): Iterable<TMove> {
    return this.inner.validMoves(state);
  }

  accepts(state: TState, move: TMove): boolean {
    return this.inner.accepts(state, move);
  }

  spacesClearedBy(state: TState, move: TMove): readonly SpaceOf<TState>[] {
    return this.inner.spacesClearedBy(state, move);
  }

  playTurn(state: TState, move: TMove): Resolution {
    const resolution = this.inner.playTurn(state, move);
    if (!resolution.wasAccepted()) return resolution;
    this.timer.start();
    if (resolution.endsTheGame()) this.timer.stop();
    return resolution;
  }
}
