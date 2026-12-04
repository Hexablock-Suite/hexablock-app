/** @jest-environment node */
import { StackCleared } from '../../src/domain/variants/hexa-sort/stack-cleared';
import { TileCount } from '../../src/domain/variants/hexa-sort/tile-count';
import { MATCH_ID } from '../support/engine/match-id';
import { GameIdMother } from '../support/mothers/game-id-mother';
import { CountMoveEventTestingApi } from '../support/testing-api/achievements/count-move-event-testing-api';

// Issue #557: the use case `CountMoveEvent` counts one event of a move for the achievements.
// It loads the counters of the game, or starts them, lets the event record its count and saves
// them. The store is the boundary: the real `LocalAchievementCounterRepository` runs over a store
// in memory. One `StackCleared` is one goal of Hexa Sort: it adds one to the total.

const SORT = GameIdMother.sort();
const SORT_GOAL = new StackCleared(SORT, MATCH_ID, 'a cell', TileCount.of(6));
const countingASortGoal = { gameId: SORT, event: SORT_GOAL };

describe('CountMoveEvent', () => {
  it('should_start_the_counters_and_save_them_when_the_game_has_none', async () => {
    const api = await new CountMoveEventTestingApi().whenTheEventIsCounted(countingASortGoal);

    api.thenItAnswersNoValue();
    await api.whenTheCountersAreReadBack(SORT);
    api
      .thenTheCountsAre({ best: 0, total: 1 })
      .thenTheStoredCountersAre(SORT, '{"version":1,"best":0,"total":1}');
  });

  it('should_add_the_event_to_the_saved_counters_when_the_game_has_counters', async () => {
    const api = await new CountMoveEventTestingApi()
      .givenTheStoredCounters(SORT, '{"version":1,"best":4,"total":2}')
      .whenTheEventIsCounted(countingASortGoal);

    api.thenItAnswersNoValue();
    await api.whenTheCountersAreReadBack(SORT);
    api.thenTheCountsAre({ best: 4, total: 3 });
  });

  // ACH-10 (#384): a saved text that the repository cannot read stays in the store.
  it('should_answer_save_failed_and_write_nothing_when_the_stored_counters_cannot_be_read', async () => {
    const api = await new CountMoveEventTestingApi()
      .givenTheStoredCounters(SORT, '{"version":9}')
      .whenTheEventIsCounted(countingASortGoal);

    api
      .thenItFailsWith('save-failed')
      .thenTheFailureMessageIs(
        'The saved counters of the achievements of a game have a version that this app does not read.',
      )
      .thenTheStoredCountersAre(SORT, '{"version":9}');
  });

  // Issues #496 and #581: the saved text comes from the device. A count that is not a whole number
  // of 0 or more is a broken value, so the use case keeps the text.
  it.each(['{"version":1,"best":-1,"total":2}', '{"version":1,"best":4,"total":1.5}'])(
    'should_answer_save_failed_and_write_nothing_when_a_stored_count_is_not_a_whole_number_of_0_or_more',
    async (saved) => {
      const api = await new CountMoveEventTestingApi()
        .givenTheStoredCounters(SORT, saved)
        .whenTheEventIsCounted(countingASortGoal);

      api.thenItFailsWith('save-failed').thenTheStoredCountersAre(SORT, saved);
    },
  );
});
