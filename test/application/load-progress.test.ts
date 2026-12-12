/** @jest-environment node */
import { Result } from '../../src/application/result';
import { Score } from '../../src/domain/shared/score';
import { GameIdMother } from '../support/mothers/game-id-mother';
import { ProgressMother } from '../support/mothers/progress-mother';
import { LoadProgressTestingApi } from '../support/testing-api/saved-progress/load-progress-testing-api';

// `LoadProgress` reads the saved progress of one game (S3-16 in #151, issue #181, APP-FR-04).
// Since #519 it answers a plain read record of layer 2, `ProgressSummary`, and never the
// `GameProgress` of the repository. So the caller holds no object that can change the progress.
// The tests run the real `LocalProgressRepository` over the in-memory `KeyValueStore`, and
// a hand double for the repository that throws, as `list-achievements.test.ts` does.

const LINES = GameIdMother.lines();

describe('LoadProgress', () => {
  // Issue #519: the answer is a plain record with the score of the saved high score.
  it('should_return_a_read_record_with_the_saved_high_score_when_the_repository_keeps_one', async () => {
    const api = await new LoadProgressTestingApi()
      .givenTheSavedProgress(ProgressMother.scored(36))
      .whenTheProgressIsLoaded(LINES);

    api.thenTheAnswerIsExactly(Result.success({ highScore: Score.of(36) }));
  });

  // Issue #519: a saved progress with level results only, as in Hexa Fit, has no high score.
  it('should_return_a_read_record_with_no_high_score_when_the_saved_progress_keeps_only_level_results', async () => {
    const FIT = GameIdMother.fit();

    const api = await new LoadProgressTestingApi()
      .givenTheSavedProgress(ProgressMother.won(FIT, 2, 'fit-01'))
      .whenTheProgressIsLoaded(FIT);

    api.thenTheAnswerIsExactly(Result.success({}));
  });

  // A game that the player never played has no saved progress, and the read is still a success.
  it('should_return_no_progress_when_the_game_has_none_saved', async () => {
    const api = await new LoadProgressTestingApi().whenTheProgressIsLoaded(LINES);

    api.thenTheAnswerIs(Result.success(undefined));
  });

  // Issue #410: the request names the game, as the request of `ListLevels` does.
  // So one `LoadProgress` reads the saved progress of every game.
  // Exception to one action per case (#637, comment 7642724176): the two ordered reads
  // must use the same use case and repository to check the game of each request.
  it('should_read_the_game_of_each_request_when_one_use_case_loads_two_games', async () => {
    const api = new LoadProgressTestingApi().givenTheSavedProgress(ProgressMother.scored(36));

    await api.whenTheProgressIsLoaded(LINES);
    api.thenTheAnswerIsExactly(Result.success({ highScore: Score.of(36) }));
    await api.whenTheProgressIsLoaded(GameIdMother.merge());

    api.thenTheAnswerIs(Result.success(undefined));
  });

  it('should_fail_with_load_failed_when_the_progress_repository_throws', async () => {
    const api = await new LoadProgressTestingApi()
      .givenAProgressStoreThatCannotBeRead()
      .whenTheProgressIsLoaded(LINES);

    api.thenItFailsWith('load-failed').thenTheFailureMessageIs('The store is gone.');
  });
});
