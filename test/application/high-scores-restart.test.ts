/** @jest-environment node */
import { Result } from '../../src/application/result';
import { HighScoreProgress } from '../../src/domain/progress/high-score-progress';
import { Score } from '../../src/domain/shared/score';
import { GameIdMother } from '../support/mothers/game-id-mother';
import {
  HighScoresRestartTestingApi,
  type ScoredGame,
} from '../support/testing-api/saved-progress/high-scores-restart-testing-api';

// The integration tests of APP-NFR-15 for the two games with no levels (issue #181, APP-FR-04),
// as `level-results-restart.test.ts` runs them for Fit and Sort. A high score that
// `SaveProgress` saves through the `HighScoreProgress` model of the game survives a restart:
// run 1 saves it over one store, and run 2 builds a new repository over the same store and
// reads the progress back with `LoadProgress`. The tests use `SaveProgress` directly, because
// no screen saves a result yet (#180 wires it).

const LINES: ScoredGame = { gameId: GameIdMother.lines(), model: new HighScoreProgress() };
const MERGE: ScoredGame = { gameId: GameIdMother.merge(), model: new HighScoreProgress() };

describe('The high scores after a restart', () => {
  // The check of APP-NFR-15 for the two games that rank by their high score (S3-03, S3-16).
  it('should_read_the_saved_high_scores_of_both_games_when_the_app_restarts_after_two_results_are_saved', async () => {
    const api = new HighScoresRestartTestingApi();

    await api.whenARunSaves(LINES, 36);
    await api.whenARunSaves(MERGE, 2048);
    await api.whenARunSaves(LINES, 20);
    await api.whenARestartedRunLoads(LINES);
    await api.whenARestartedRunLoads(MERGE);

    api
      .thenTheSaveAnswersAre(
        Result.success(undefined),
        Result.success(undefined),
        Result.success(undefined),
      )
      // The worse result of 20 points does not replace the high score of 36 (DS-12).
      .thenTheLoadOfIsExactly(LINES, Result.success({ highScore: Score.of(36) }))
      .thenTheLoadOfIsExactly(MERGE, Result.success({ highScore: Score.of(2048) }));
  });

  // A game that run 1 never played loads no progress after the restart.
  it('should_load_no_progress_when_the_restarted_app_reads_a_game_with_nothing_saved', async () => {
    const api = await new HighScoresRestartTestingApi()
      .givenARunSaved(LINES, 36)
      .whenARestartedRunLoads(MERGE);

    api.thenTheLoadOfIs(MERGE, Result.success(undefined));
  });
});
