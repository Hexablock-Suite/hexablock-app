/** @jest-environment node */
import { SavedGameTestingApi } from '../support/testing-api/saved-game/saved-game-testing-api';
import { SavedLevelTestingApi } from '../support/testing-api/saved-game/saved-level-testing-api';

// Issue #685: the game screen of a timed game shows the time of play going up each second. Each
// second, `GamePresenter.onTick()` asks `ReadPlayTime` of the root, so the screen reads no clock
// (#175). The tests run the presenter of a real composition root with a manual clock.

afterEach(() => jest.restoreAllMocks());

// The screen of the level `fit-01` with its first move played: the clock of the level runs. The
// backend gives an invented copy of `fit-01`, so no case plays the bundled file (#639).
async function fitScreenInPlay(): Promise<SavedLevelTestingApi> {
  const api = new SavedLevelTestingApi();
  await api.whenTheScreenOfTheLevelOpens('fit-01');
  await api.whenTheWitnessMoveIsPlayed(0);
  return api;
}

describe('GamePresenter clock', () => {
  it('should_update_the_time_when_the_same_screen_ticks_again', async () => {
    const api = await fitScreenInPlay();
    await api.whenTimePasses(12_000);
    await api.whenTheScreenTicks();
    api.thenTheScreenShowsTheTime('0:12');
    await api.whenTimePasses(61_000);
    await api.whenTheScreenTicks();

    api.thenTheScreenShowsTheTime('1:13');
  });

  it('should_keep_the_time_still_when_the_screen_ticks_during_the_pause', async () => {
    const api = await fitScreenInPlay();
    await api.whenTimePasses(5_000);
    await api.whenTheScreenTicks();
    await api.whenTheScreenPauses();
    await api.whenTimePasses(60_000);
    await api.whenTheScreenTicks();
    api.thenTheScreenShowsTheTime('0:05');
    await api.whenTheScreenResumes();
    await api.whenTimePasses(2_000);

    await api.whenTheScreenTicks();

    api.thenTheScreenShowsTheTime('0:07');
  });

  it('should_show_no_time_when_the_screen_of_a_game_with_no_timer_ticks', async () => {
    const api = new SavedGameTestingApi();
    await api.whenTheGameScreenOpens();
    await api.whenAMoveIsPlayed();

    await api.whenTheScreenTicks();

    api.thenTheScreenShowsTheTime(undefined).thenTheLogHasNo('ReadPlayTime');
  });
});
