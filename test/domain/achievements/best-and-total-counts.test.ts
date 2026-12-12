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
  // ACH-11 (issue #467): `achievement-owners.test.ts` checks the merged counts through `Login`.
  it('should_leave_the_other_counters_as_they_were_when_the_counters_of_one_game_merge', () => {
    const counters = AchievementCounters.start(LINES);
    const anonymous = AchievementCounters.start(LINES);
    anonymous.recordBest(count(7));
    anonymous.addToTotal(count(4));

    counters.mergeWith(anonymous);

    expect(countersContentOf(anonymous)).toEqual({ gameId: LINES, best: 7, total: 4 });
  });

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
