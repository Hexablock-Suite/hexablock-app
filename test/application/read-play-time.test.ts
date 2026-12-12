/** @jest-environment node */
import { GameMoveMother } from '../support/mothers/game-move-mother';
import { ReadPlayTimeTestingApi } from '../support/testing-api/game/read-play-time-testing-api';
import { SavedLevelTestingApi } from '../support/testing-api/saved-game/saved-level-testing-api';

// `ReadPlayTime` gives the time of play of the running game (#685), so the game screen of a timed
// game shows it going up each second and reads no clock (#175). The root reads it from its level
// clock, so a pause still stops it (TIM-04) and a continued game goes on from its saved time
// (SAV-13).

// A started Fit level of three dominoes with its first move played: its clock runs.
const fitInPlay = () =>
  new ReadPlayTimeTestingApi()
    .givenAStartedFitLevelOfThreeDominoes()
    .givenAPlayedMove(GameMoveMother.placeA());

describe('ReadPlayTime', () => {
  it('should_give_the_time_since_the_first_turn_when_the_play_time_is_read', async () => {
    const api = await fitInPlay().givenTimeHasPassed(1_000).whenThePlayTimeIsRead();

    api.thenThePlayTimeIs(1_000);
  });

  it('should_give_a_later_elapsed_time_when_the_same_level_is_read_again', async () => {
    const api = await fitInPlay()
      .givenTimeHasPassed(1_000)
      .givenThePlayTimeWasRead()
      .givenTimeHasPassed(2_000)
      .whenThePlayTimeIsRead();

    api.thenThePlayTimeIs(3_000);
  });

  // TIM-04: the paused time does not count.
  it('should_keep_the_time_of_the_pause_when_the_level_is_paused', async () => {
    const api = await fitInPlay()
      .givenTimeHasPassed(1_000)
      .givenTheGameIsPaused()
      .givenTimeHasPassed(60_000)
      .whenThePlayTimeIsRead();

    api.thenThePlayTimeIs(1_000);
  });

  // TIM-04: the same clock goes on after the resume.
  it('should_go_on_from_the_time_of_the_pause_when_the_level_is_resumed', async () => {
    const api = await fitInPlay()
      .givenTimeHasPassed(1_000)
      .givenTheGameIsPaused()
      .givenTimeHasPassed(60_000)
      .givenTheGameIsResumed()
      .givenTimeHasPassed(2_000)
      .whenThePlayTimeIsRead();

    api.thenThePlayTimeIs(3_000);
  });

  it('should_keep_the_time_still_when_the_level_has_ended', async () => {
    const api = await fitInPlay()
      .givenTimeHasPassed(2_000)
      .givenAPlayedMove(GameMoveMother.placeB())
      .givenTimeHasPassed(3_000)
      .givenAPlayedMove(GameMoveMother.placeC())
      .givenTimeHasPassed(60_000)
      .whenThePlayTimeIsRead();

    api.thenTheGameHasEnded().thenThePlayTimeIs(5_000);
  });

  it('should_answer_no_time_when_the_game_has_no_timer', async () => {
    const api = await new ReadPlayTimeTestingApi().givenAStartedLinesGame().whenThePlayTimeIsRead();

    api.thenItSucceedsWith(undefined);
  });

  it('should_return_a_no_running_game_failure_when_no_game_is_running', async () => {
    const api = await new ReadPlayTimeTestingApi()
      .givenAFitLevelOfThreeDominoes()
      .whenThePlayTimeIsRead();

    api.thenItFailsWith('no-running-game').thenTheFailureMessageIs('No game is running.');
  });

  it('should_return_a_read_failed_failure_when_the_repository_throws', async () => {
    const api = await new ReadPlayTimeTestingApi()
      .givenAGameRepositoryThatCannotRead()
      .whenThePlayTimeIsRead();

    api.thenItFailsWith('read-failed').thenTheFailureMessageIs('The repository cannot read.');
  });
});

// The backend of the composition root gives an invented copy of `fit-01`, so the case plays no
// bundled file (#639).
describe('ReadPlayTime on a continued level (SAV-13)', () => {
  it('should_go_on_from_the_saved_time_when_a_saved_level_is_continued', async () => {
    const api = await new SavedLevelTestingApi()
      .givenALevelInProgress('fit-01')
      .givenTimeHasPassed(10_000)
      .givenTheGameIsKept()
      .givenTheAppHasRestarted()
      .givenTimeHasPassed(3_600_000)
      .givenTheSavedGameIsContinued()
      .givenTimeHasPassed(5_000)
      .whenThePlayTimeIsRead();

    api.thenThePlayTimeIs(15_000);
  });
});
