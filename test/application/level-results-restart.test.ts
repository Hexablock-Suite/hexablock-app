/** @jest-environment node */
import { Result } from '../../src/application/result';
import { GameIdMother } from '../support/mothers/game-id-mother';
import { fitModelOf, sortModelOf } from '../support/testing-api/saved-progress/level-models';
import {
  LevelResultsRestartTestingApi,
  type LevelGame,
} from '../support/testing-api/saved-progress/level-results-restart-testing-api';

// The integration tests of APP-NFR-15 for the two games with levels (issue #183, APP-FR-09). A
// level result that `SaveProgress` saves survives a restart of the app, and `ListLevels` gives it
// back with its stars and its status (S3-04 and S3-12 in #151). The tests run the real
// `BundledLevelRepository` over the invented level files of `LevelFileMother`, so no case reads a
// bundled level (issue #639), and the real `LocalProgressRepository` over the in-memory
// `KeyValueStore`. A restart builds every repository, progress model and use case again over the
// same store. The store keeps only texts, so only the saved text crosses a restart.

// The invented `fit-01` gives one star for 12 moves in 120 s, two stars for 8 moves in 60 s,
// and three stars for 4 moves in 30 s. Its witness places its three pieces in three moves.
const FIT: LevelGame = {
  gameId: GameIdMother.fit(),
  levelIds: ['fit-01', 'fit-02'],
  modelOf: fitModelOf,
  best: { moves: 3, ms: 25_000, stars: 3 },
  worse: [
    { moves: 3, ms: 28_000, stars: 3 },
    { moves: 4, ms: 25_000, stars: 3 },
    { moves: 9, ms: 90_000, stars: 1 },
  ],
};

// The invented `sort-01` gives one star for 4 moves, two stars for 3 moves and three stars for
// 2 moves. A Sort level has no timer, so a play has no time.
// The best play counts 1 move, which `SaveProgress` stores
// as it gets it, so a worse play keeps equal stars and more moves (DS-4).
const SORT: LevelGame = {
  gameId: GameIdMother.sort(),
  levelIds: ['sort-01', 'sort-02'],
  modelOf: sortModelOf,
  best: { moves: 1, stars: 3 },
  worse: [
    { moves: 2, stars: 3 },
    { moves: 5, stars: 0 },
  ],
};

describe.each([
  ['Hexa Fit', FIT],
  ['Hexa Sort', SORT],
])('The level results of %s after a restart', (_name, game) => {
  // Approved ordered save, restart, list and repository-read exceptions:
  // https://github.com/Hexablock-Suite/hexablock-app/issues/637#issuecomment-7645050029
  // Done when of issue #183: the check of #42 (APP-NFR-15) for this game.
  // The saved record also keeps the moves and the time of the play.
  it('should_list_the_saved_stars_and_status_when_the_app_restarts_after_a_level_is_won', async () => {
    const api = new LevelResultsRestartTestingApi(game);

    await api.whenOneRunSaves(game.best);
    await api.whenARestartedRunReadsTheLevels();
    await api.whenTheRestartedRunReadsSavedProgress();

    api
      .thenTheSaveAnswersAre(Result.success({ newRecord: true }))
      .thenTheListShowsTheFirstLevelWonWithTheBestStars()
      .thenTheSavedProgressKeeps(game.best);
  });

  // Done when of issue #183: a worse result does not replace the best one (DS-4, DS-12).
  // The last worse play wins fewer stars, so a replaced best result changes the listed stars.
  it('should_keep_the_best_result_when_a_worse_result_of_the_level_is_saved_after_a_restart', async () => {
    const api = new LevelResultsRestartTestingApi(game).givenARunSaved(game.best);

    for (const play of game.worse) await api.whenOneRunSaves(play);
    await api.whenARestartedRunReadsTheLevels();
    await api.whenTheRestartedRunReadsSavedProgress();

    api
      .thenTheSaveAnswersAre(...game.worse.map(() => Result.success({ newRecord: false })))
      .thenTheListShowsTheFirstLevelWonWithTheBestStars()
      // The list shows only the stars. The saved records show the steps of the moves and the time.
      .thenTheSavedProgressKeepsOnly(game.best, game.worse);
  });
});
