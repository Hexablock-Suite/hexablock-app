/** @jest-environment node */
import { GameMoveMother } from '../support/mothers/game-move-mother';
import { LevelTimeTestingApi } from '../support/testing-api/game/level-time-testing-api';
import { ReadPlayTimeTestingApi } from '../support/testing-api/game/read-play-time-testing-api';

// The time of a Hexa Fit level reaches the answers of the use cases (issue 157, DS-5, DS-6).
// The path: `TimedRulesDecorator`, `GameEngine.elapsedTime()` and `MoveResult.elapsedMs`.

// The stars by time of a won play enter through `SaveProgress` (save-progress-stars.test.ts).

describe('The time of a Fit level', () => {
  it('should_count_no_time_when_a_fit_level_starts', async () => {
    const api = await new LevelTimeTestingApi().givenAFitLevelOfThreeDominoes().whenTheGameStarts();

    api.thenTheAnswerTook(0);
  });

  // TIM-02: the time before the first turn does not count.
  it('should_count_no_time_when_the_first_piece_of_a_fit_level_is_placed', async () => {
    const api = await new LevelTimeTestingApi()
      .givenAStartedFitLevelOfThreeDominoes()
      .givenTimeHasPassed(9_000)
      .whenTheMoveIsPlayed(GameMoveMother.placeA());

    api.thenTheAnswerTook(0);
  });

  it('should_count_the_time_since_the_first_turn_when_the_second_piece_is_placed', async () => {
    const api = await new LevelTimeTestingApi()
      .givenAFitLevelWhoseFirstPieceIsPlaced()
      .givenTimeHasPassed(2_000)
      .whenTheMoveIsPlayed(GameMoveMother.placeB());

    api.thenTheAnswerTook(2_000);
  });

  it('should_count_the_time_since_the_first_turn_when_the_last_piece_wins_the_fit_level', async () => {
    const api = await new LevelTimeTestingApi()
      .givenAFitLevelWhoseFirstPieceIsPlaced()
      .givenTimeHasPassed(2_000)
      .givenTheMoveIsPlayed(GameMoveMother.placeB())
      .givenTimeHasPassed(3_000)
      .whenTheMoveIsPlayed(GameMoveMother.placeC());

    api.thenTheAnswerTook(5_000);
  });

  it('should_win_the_fit_level_in_three_moves_when_the_last_piece_is_placed', async () => {
    const api = await new LevelTimeTestingApi()
      .givenAFitLevelWhoseFirstPieceIsPlaced()
      .givenTheMoveIsPlayed(GameMoveMother.placeB())
      .whenTheMoveIsPlayed(GameMoveMother.placeC());

    api.thenTheLevelIsWon().thenTheAnswerCountsMoves(3);
  });

  it('should_keep_the_time_of_the_victory_when_time_passes_after_the_fit_level_is_won', async () => {
    const api = await new LevelTimeTestingApi()
      .givenAWonFitLevelOfThreeDominoes()
      .whenTimePasses(60_000);

    api.thenTheGameTimeIs(5_000);
  });

  // The undo takes the move back and leaves the time.
  it('should_keep_the_time_when_a_move_is_undone', async () => {
    const api = await new LevelTimeTestingApi()
      .givenAFitLevelWhoseFirstPieceIsPlaced()
      .givenTimeHasPassed(1_000)
      .givenTheMoveIsPlayed(GameMoveMother.placeB())
      .givenTimeHasPassed(1_000)
      .whenTheLastMoveIsUndone();

    api.thenTheAnswerTook(2_000);
  });

  it('should_keep_the_clock_running_when_a_move_follows_an_undo', async () => {
    const api = await new LevelTimeTestingApi()
      .givenAFitLevelWhoseFirstPieceIsPlaced()
      .givenTimeHasPassed(1_000)
      .givenTheMoveIsPlayed(GameMoveMother.placeB())
      .givenTimeHasPassed(1_000)
      .givenTheLastMoveIsUndone()
      .givenTimeHasPassed(1_000)
      .whenTheMoveIsPlayed(GameMoveMother.placeB());

    api.thenTheAnswerTook(3_000);
  });

  it('should_count_only_the_moves_on_the_board_when_a_move_follows_an_undo', async () => {
    const api = await new LevelTimeTestingApi()
      .givenAFitLevelWhoseFirstPieceIsPlaced()
      .givenTheMoveIsPlayed(GameMoveMother.placeB())
      .givenTheLastMoveIsUndone()
      .whenTheMoveIsPlayed(GameMoveMother.placeB());

    api.thenTheAnswerCountsMoves(2);
  });

  it('should_start_the_level_clock_on_the_first_accepted_move_when_the_first_move_is_rejected', async () => {
    const api = await new LevelTimeTestingApi()
      .givenAStartedFitLevelOfThreeDominoes()
      .givenARejectedMove()
      .givenTimeHasPassed(9_000)
      .whenTheMoveIsPlayed(GameMoveMother.placeA());

    api.thenTheAnswerTook(0);
  });

  it('should_give_no_elapsed_ms_field_when_lines_has_no_timer', async () => {
    const api = await new LevelTimeTestingApi().givenAStartedLinesGame();

    await api.whenTheFirstValidMoveIsPlayed();

    api.thenNoAnswerHasTheField('elapsedMs');
  });

  it('should_give_no_elapsed_ms_field_when_merge_has_no_timer', async () => {
    const api = await new LevelTimeTestingApi().givenAStartedMergeGame();

    await api.whenTheFirstValidMoveIsPlayed();

    api.thenNoAnswerHasTheField('elapsedMs');
  });
});

// Issue #46: the backend asks for the time of each level result (DS-5), so Sort times its levels
// with `LevelTimer`, as Fit does. Sort gives no star by time (D22).
describe('The time of a Sort level', () => {
  it('should_count_no_time_when_a_sort_level_starts', async () => {
    const api = await new LevelTimeTestingApi().givenASortLevel().whenTheGameStarts();

    api.thenTheAnswerTook(0);
  });

  // TIM-02: the time before the first turn does not count.
  it('should_count_no_time_when_the_first_stack_of_a_sort_level_is_placed', async () => {
    const api = await new LevelTimeTestingApi()
      .givenAStartedSortLevel()
      .givenTimeHasPassed(9_000)
      .whenTheFirstValidMoveIsPlayed();

    api.thenTheAnswerTook(0);
  });

  it('should_count_the_time_since_the_first_turn_when_the_time_of_a_sort_level_is_read', async () => {
    const api = await new ReadPlayTimeTestingApi()
      .givenAStartedSortLevel()
      .givenTimeHasPassed(9_000)
      .givenTheFirstValidMoveIsPlayed()
      .givenTimeHasPassed(4_000)
      .whenThePlayTimeIsRead();

    api.thenThePlayTimeIs(4_000);
  });
});
