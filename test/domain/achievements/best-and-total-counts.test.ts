/** @jest-environment node */
import { AchievementCount } from '../../../src/domain/achievements/achievement-count';
import { AchievementCounters } from '../../../src/domain/achievements/achievement-counters';
import { GameId } from '../../../src/domain/shared/game-id';
import { countersContentOf } from '../../support/engine/counters-content';

// Issue #363 (part 3 of #277): the counters of the achievements of one game.
// The best count keeps the highest count of one move, such as the most lines at once or the
// highest tile. The total adds each count, such as the goals of every Sort game.

const LINES = GameId.of('hexa-lines');
const count = (value: number) => AchievementCount.of(value);

describe('the best count and the total of the achievements of one game', () => {
  it('should_start_with_a_best_and_a_total_of_zero_when_the_counters_of_a_game_start', () => {
    const counters = AchievementCounters.start(LINES);

    expect(countersContentOf(counters)).toEqual({ gameId: LINES, best: 0, total: 0 });
    expect(counters.bestReaches(count(1))).toBe(false);
    expect(counters.totalReaches(count(0))).toBe(true);
  });

  it('should_keep_the_highest_best_when_a_lower_count_is_recorded_after_it', () => {
    const counters = AchievementCounters.start(LINES);

    counters.recordBest(count(2));
    counters.recordBest(count(3));
    counters.recordBest(count(1));

    expect(countersContentOf(counters)).toEqual({ gameId: LINES, best: 3, total: 0 });
    expect(counters.bestReaches(count(3))).toBe(true);
    expect(counters.bestReaches(count(4))).toBe(false);
  });

  it('should_add_each_count_to_the_total_when_counts_are_added', () => {
    const counters = AchievementCounters.start(GameId.of('hexa-sort'));

    counters.addToTotal(count(1));
    counters.addToTotal(count(2));

    expect(countersContentOf(counters).total).toBe(3);
    expect(counters.totalReaches(count(3))).toBe(true);
    expect(counters.totalReaches(count(4))).toBe(false);
  });

  // ACH-11 (issue #467): the merge of the anonymous counters into the counters of an account.
  it.each([
    { mine: [5, 2], other: [7, 4], merged: [7, 6] },
    { mine: [5, 2], other: [3, 4], merged: [5, 6] },
  ])(
    'should_keep_the_higher_best_and_add_the_totals_when_counters_of_one_game_merge',
    ({ mine, other, merged }) => {
      const counters = AchievementCounters.start(LINES);
      counters.recordBest(count(mine[0]));
      counters.addToTotal(count(mine[1]));
      const anonymous = AchievementCounters.start(LINES);
      anonymous.recordBest(count(other[0]));
      anonymous.addToTotal(count(other[1]));

      counters.mergeWith(anonymous);

      expect(countersContentOf(counters)).toEqual({
        gameId: LINES,
        best: merged[0],
        total: merged[1],
      });
      expect(countersContentOf(anonymous)).toEqual({
        gameId: LINES,
        best: other[0],
        total: other[1],
      });
    },
  );

  it('should_refuse_the_merge_when_the_counters_belong_to_another_game', () => {
    const counters = AchievementCounters.start(LINES);
    const other = AchievementCounters.start(GameId.of('hexa-merge'));
    other.addToTotal(count(4));

    expect(() => counters.mergeWith(other)).toThrow(
      new RangeError('Counters merge only counters of their own game.'),
    );
    expect(countersContentOf(counters)).toEqual({ gameId: LINES, best: 0, total: 0 });
  });

  it('should_be_equal_when_two_counters_belong_to_one_game', () => {
    const first = AchievementCounters.start(LINES);
    first.recordBest(count(3));

    expect(first.equals(AchievementCounters.start(LINES))).toBe(true);
    expect(first.equals(AchievementCounters.start(GameId.of('hexa-merge')))).toBe(false);
  });
});
