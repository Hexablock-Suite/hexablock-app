import type { SnapshotOf } from '../../../src/domain/engine/board/board-state';
import type { IScoringPolicy } from '../../../src/domain/engine/turn/scoring-policy';
import type { Score } from '../../../src/domain/shared/score';

// A double of the scoring of a game (rule R-rule-tests). Its first call throws, so the turn
// fails after the rules played it on a copy. Each later call asks `inner` for the points.
export class ScoringThatThrowsOnce<TState> implements IScoringPolicy<TState> {
  private thrown = false;

  constructor(private readonly inner: IScoringPolicy<TState>) {}

  score(before: SnapshotOf<TState>, after: SnapshotOf<TState>): Score {
    if (!this.thrown) {
      this.thrown = true;
      throw new RangeError('The scoring broke.');
    }
    return this.inner.score(before, after);
  }
}
