/** @jest-environment node */
import { Result } from '../../src/application/result';
import { HighScoreProgress } from '../../src/domain/progress/high-score-progress';
import { Score } from '../../src/domain/shared/score';
import { GameIdMother } from '../support/mothers/game-id-mother';
import {
  HighScoresRestartTestingApi,
  type ScoredGame,
} from '../support/testing-api/saved-progress/high-scores-restart-testing-api';

// The integration tests of APP-NFR-15 for the two games with no levels (issues #181 and #182,
// APP-FR-04), once per game, as `level-results-restart.test.ts` runs them for Fit and Sort.
// A high score that `SaveProgress` saves through the `HighScoreProgress` model of the game
// survives a restart. Each save and each load is a new run of the app: it builds a new
// repository over the same store, and `LoadProgress` reads the progress back.
const LINES: ScoredGame = { gameId: GameIdMother.lines(), model: new HighScoreProgress() };
const MERGE: ScoredGame = { gameId: GameIdMother.merge(), model: new HighScoreProgress() };

describe.each([
  ['Hexa Lines', LINES, 36, 20],
  ['Hexa Merge', MERGE, 2048, 1024],
])('The high score of %s after a restart', (_name, game, high, lower) => {
  // Done when of issue #182: the check of APP-NFR-15 for this game (S3-03, S3-16).
  it('should_read_the_saved_high_score_when_the_app_restarts_after_a_result_is_saved', async () => {
    const api = new HighScoresRestartTestingApi();

    await api.whenARunSaves(game, high);
    await api.whenARestartedRunLoads(game);

    api
      .thenTheSaveAnswersAre(Result.success({ newRecord: true }))
      .thenTheLoadOfIsExactly(game, Result.success({ highScore: Score.of(high) }));
  });

  // Done when of issue #182: a lower score does not replace the saved high score (DS-12).
  // A new run saves the lower score, so it reads the high score from the store first.
  it('should_keep_the_high_score_when_a_lower_score_is_saved_after_a_restart', async () => {
    const api = new HighScoresRestartTestingApi().givenARunSaved(game, high);

    await api.whenARunSaves(game, lower);
    await api.whenARestartedRunLoads(game);

    api
      .thenTheSaveAnswersAre(Result.success({ newRecord: false }))
      .thenTheLoadOfIsExactly(game, Result.success({ highScore: Score.of(high) }));
  });
});

describe('The high scores after a restart', () => {
  // A game that run 1 never played loads no progress after the restart.
  it('should_load_no_progress_when_the_restarted_app_reads_a_game_with_nothing_saved', async () => {
    const api = await new HighScoresRestartTestingApi()
      .givenARunSaved(LINES, 36)
      .whenARestartedRunLoads(MERGE);

    api.thenTheLoadOfIs(MERGE, Result.success(undefined));
  });
});
