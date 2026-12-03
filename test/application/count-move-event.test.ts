/** @jest-environment node */
import { LocalAchievementCounterRepository } from '../../src/adapters/local-achievement-counter-repository';
import { CountMoveEvent } from '../../src/application/achievements/count-move-event';
import { GameId } from '../../src/domain/shared/game-id';
import { StackCleared } from '../../src/domain/variants/hexa-sort/stack-cleared';
import { TileCount } from '../../src/domain/variants/hexa-sort/tile-count';
import { InMemoryKeyValueStore } from '../support/adapters/in-memory-key-value-store';
import { errorOf, valueOf } from '../support/application/game-use-cases';
import { countsOf } from '../support/engine/counters-content';
import { MATCH_ID } from '../support/engine/match-id';

// Issue #557: the use case `CountMoveEvent` counts one event of a move for the achievements.
// It loads the counters of the game, or starts them, lets the event record its count and saves
// them. The store is the boundary: the real `LocalAchievementCounterRepository` runs over a store
// in memory. One `StackCleared` is one goal of Hexa Sort: it adds one to the total.

const SORT = GameId.of('hexa-sort');
const KEY = 'achievement-counters:hexa-sort';
const SORT_GOAL = new StackCleared(SORT, MATCH_ID, 'a cell', TileCount.of(6));

// The use case over the real counter repository of `store`.
function countingOver(store: InMemoryKeyValueStore) {
  const counters = new LocalAchievementCounterRepository(store);
  return { counters, countMoveEvent: new CountMoveEvent(counters) };
}

describe('CountMoveEvent', () => {
  it('should_start_the_counters_and_save_them_when_the_game_has_none', async () => {
    const store = new InMemoryKeyValueStore();
    const { counters, countMoveEvent } = countingOver(store);

    const result = await countMoveEvent.execute({ gameId: SORT, event: SORT_GOAL });

    expect(valueOf(result)).toBeUndefined();
    expect(countsOf(await counters.load(SORT))).toEqual({ best: 0, total: 1 });
    await expect(store.get(KEY)).resolves.toBe('{"version":1,"best":0,"total":1}');
  });

  it('should_add_the_event_to_the_saved_counters_when_the_game_has_counters', async () => {
    const store = new InMemoryKeyValueStore();
    await store.set(KEY, '{"version":1,"best":4,"total":2}');
    const { counters, countMoveEvent } = countingOver(store);

    const result = await countMoveEvent.execute({ gameId: SORT, event: SORT_GOAL });

    expect(valueOf(result)).toBeUndefined();
    expect(countsOf(await counters.load(SORT))).toEqual({ best: 4, total: 3 });
  });

  // ACH-10 (#384): a saved text that the repository cannot read stays in the store.
  it('should_answer_save_failed_and_write_nothing_when_the_stored_counters_cannot_be_read', async () => {
    const store = new InMemoryKeyValueStore();
    await store.set(KEY, '{"version":9}');
    const { countMoveEvent } = countingOver(store);

    const result = await countMoveEvent.execute({ gameId: SORT, event: SORT_GOAL });

    const error = errorOf(result);
    expect(error.code).toBe('save-failed');
    expect(error.message).toBe(
      'The saved counters of the achievements of a game have a version that this app does not read.',
    );
    await expect(store.get(KEY)).resolves.toBe('{"version":9}');
  });

  // Issues #496 and #581: the saved text comes from the device. A count that is not a whole number
  // of 0 or more is a broken value, so the use case keeps the text.
  it.each(['{"version":1,"best":-1,"total":2}', '{"version":1,"best":4,"total":1.5}'])(
    'should_answer_save_failed_and_write_nothing_when_a_stored_count_is_not_a_whole_number_of_0_or_more',
    async (saved) => {
      const store = new InMemoryKeyValueStore();
      await store.set(KEY, saved);
      const { countMoveEvent } = countingOver(store);

      const result = await countMoveEvent.execute({ gameId: SORT, event: SORT_GOAL });

      expect(errorOf(result).code).toBe('save-failed');
      await expect(store.get(KEY)).resolves.toBe(saved);
    },
  );
});
