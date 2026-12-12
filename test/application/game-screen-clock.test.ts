/** @jest-environment node */
import { SavedGameTestingApi } from '../support/testing-api/saved-game/saved-game-testing-api';
import { SavedLevelTestingApi } from '../support/testing-api/saved-game/saved-level-testing-api';

// Issue #685: the game screen of a timed game shows the time of play going up each second. Each
// second, `GamePresenter.onTick()` asks `ReadPlayTime` of the root, so the screen reads no clock
// (#175). The tests run the presenter of a real composition root with a manual clock.

afterEach(() => jest.restoreAllMocks());

// The screen of the level `fit-01` with its first move played: the clock of the level runs. The
// backend gives an invented copy of `fit-01`, so no case plays the bundled file (#639).
const fitScreenInPlay = () =>
  new SavedLevelTestingApi().givenTheGameScreenIsOpen('fit-01').givenTheWitnessMovesArePlayed(0);

// The screen of a Hexa Merge game with its first move played. Hexa Merge has no timer.
const mergeScreenInPlay = () =>
  new SavedGameTestingApi().givenTheGameScreenIsOpen().givenAPlayedMove();

describe('GamePresenter clock', () => {
  it('should_show_the_time_of_play_when_the_screen_ticks', async () => {
    const api = await fitScreenInPlay().givenTimeHasPassed(12_000).whenTheScreenTicks();

    api.thenTheScreenShowsTheTime('0:12');
  });

  it('should_update_the_time_when_the_same_screen_ticks_again', async () => {
    const api = await fitScreenInPlay()
      .givenTimeHasPassed(12_000)
      .givenTheScreenHasTicked()
      .givenTimeHasPassed(61_000)
      .whenTheScreenTicks();

    api.thenTheScreenShowsTheTime('1:13');
  });

  it('should_keep_the_time_still_when_the_screen_ticks_during_the_pause', async () => {
    const api = await fitScreenInPlay()
      .givenTimeHasPassed(5_000)
      .givenTheScreenHasTicked()
      .givenTheScreenIsPaused()
      .givenTimeHasPassed(60_000)
      .whenTheScreenTicks();

    api.thenTheScreenShowsTheTime('0:05');
  });

  it('should_go_on_from_the_time_of_the_pause_when_the_screen_ticks_after_the_resume', async () => {
    const api = await fitScreenInPlay()
      .givenTimeHasPassed(5_000)
      .givenTheScreenIsPaused()
      .givenTimeHasPassed(60_000)
      .givenTheScreenIsResumed()
      .givenTimeHasPassed(2_000)
      .whenTheScreenTicks();

    api.thenTheScreenShowsTheTime('0:07');
  });

  it('should_show_no_time_when_the_screen_of_a_game_with_no_timer_ticks', async () => {
    const api = await mergeScreenInPlay().whenTheScreenTicks();

    api.thenTheScreenShowsTheTime(undefined);
  });

  it('should_not_read_the_play_time_when_the_screen_of_a_game_with_no_timer_ticks', async () => {
    const api = await mergeScreenInPlay().whenTheScreenTicks();

    api.thenTheLogHasNo('ReadPlayTime');
  });
});
