/** @jest-environment node */
import { ScoreOverflowTestingApi } from '../support/testing-api/game/score-overflow-testing-api';

const MESSAGE = 'The sum of two scores cannot pass the largest safe integer.';

const overflowingGame = () =>
  new ScoreOverflowTestingApi().givenAGameOneMoveFromAScorePastTheLargestSafeInteger();

// Before issue #203 the total became `Infinity`, the turn stayed saved and the `GameEnded`
// event threw. A `Score` checks its sum, so the turn now throws before the engine saves it.
describe('a total score that passes the largest safe integer', () => {
  it('should_return_a_move_failed_error_when_the_points_of_the_turn_pass_the_largest_safe_integer', async () => {
    const api = await overflowingGame().whenTheMoveIsApplied();

    api.thenItFailsWith('move-failed').thenTheFailureMessageIs(MESSAGE);
  });

  it('should_leave_the_turn_unsaved_when_the_points_of_the_turn_pass_the_largest_safe_integer', async () => {
    const api = await overflowingGame().whenTheMoveIsApplied();

    api.thenTheGameIsAsBeforeTheTurn();
  });

  it('should_publish_no_event_when_the_points_of_the_turn_pass_the_largest_safe_integer', async () => {
    const api = await overflowingGame().whenTheMoveIsApplied();

    api.thenNothingIsPublished();
  });

  it('should_throw_a_range_error_and_keep_the_game_when_the_engine_plays_that_turn', async () => {
    const api = await overflowingGame().whenTheEnginePlaysTheMove();

    api
      .thenTheEngineThrows(new RangeError(MESSAGE))
      .thenTheGameIsAsBeforeTheTurn()
      .thenTheEngineHoldsNoEvent();
  });
});
