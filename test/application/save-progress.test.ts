/** @jest-environment node */
import { Result } from '../../src/application/result';
import { GameIdMother } from '../support/mothers/game-id-mother';
import { ProgressMother } from '../support/mothers/progress-mother';
import { SessionMother } from '../support/mothers/session-mother';
import { SaveProgressTestingApi } from '../support/testing-api/saved-progress/save-progress-testing-api';

// `SaveProgress` records a `GameResult` in the progress of its game with the progress model
// of the variant, and saves the progress through the `ProgressRepository` port (issue #164).
// The tests run the real `LocalProgressRepository` over the in-memory `KeyValueStore`,
// as the integration tests of APP-NFR-15 do. `ProgressMother` builds the results and the records
// (issue #811): `fitResult()` and `fitLevel('fit-01', ...)` are of the Fit level `fit-01`, and
// `sortResult()` is of the Sort level `sort-01`.

const FIT = GameIdMother.fit();
const LINES = GameIdMother.lines();
const SORT = GameIdMother.sort();
const MERGE = GameIdMother.merge();
const ADA = SessionMother.ada();
const { fitResult, fitLevel, highScore, scoreResult, sortResult } = ProgressMother;

describe('SaveProgress', () => {
  // Done when of issue #164: both games' progress loads from the shared store after a restart.
  it('should_load_back_the_fit_progress_when_a_lines_result_is_saved_after_it', async () => {
    const api = new SaveProgressTestingApi().givenAFitResultIsSaved(fitResult(1, 3000));

    await api.whenALinesResultIsSaved(scoreResult(LINES, 36));
    await api.thenTheProgressIsReadAfterARestart();

    api.thenTheFitProgressIs(ProgressMother.fit(fitLevel('fit-01', 1, 1, 3000)));
  });

  it('should_load_back_the_lines_progress_when_its_result_is_saved_after_fit', async () => {
    const api = new SaveProgressTestingApi().givenAFitResultIsSaved(fitResult(1, 3000));

    await api.whenALinesResultIsSaved(scoreResult(LINES, 36));
    await api.thenTheProgressIsReadAfterARestart();

    api.thenTheLinesProgressIs(ProgressMother.scored(36));
  });

  // A worse Fit result does not replace the stored best one (DS-4, DS-12).
  it('should_keep_the_stored_best_fit_result_when_a_worse_result_is_saved', async () => {
    const api = new SaveProgressTestingApi().givenAFitResultIsSaved(fitResult(1, 3000));

    await api.whenAFitResultIsSaved(fitResult(2, 1000));
    await api.thenTheProgressIsReadAfterARestart();

    api
      .thenTheAnswersAre(Result.success({ newRecord: false }))
      // Two moves win no star, so the stored play with one star stays.
      .thenTheFitProgressKeeps(fitLevel('fit-01', 1, 1, 3000))
      .thenTheFitProgressDoesNotKeep(fitLevel('fit-01', 0, 2, 1000));
  });

  it('should_keep_the_stored_lines_score_when_a_worse_score_is_saved', async () => {
    const api = new SaveProgressTestingApi().givenALinesResultIsSaved(scoreResult(LINES, 36));

    await api.whenALinesResultIsSaved(scoreResult(LINES, 20));
    await api.thenTheProgressIsReadAfterARestart();

    api
      .thenTheAnswersAre(Result.success({ newRecord: false }))
      .thenTheLinesProgressKeeps(highScore(36))
      .thenTheLinesProgressDoesNotKeep(highScore(20));
  });

  it('should_replace_the_stored_result_when_a_better_result_is_saved', async () => {
    const api = new SaveProgressTestingApi().givenAFitResultIsSaved(fitResult(1, 3000));

    await api.whenAFitResultIsSaved(fitResult(1, 1000));
    await api.thenTheProgressIsReadAfterARestart();

    api
      .thenTheFitProgressKeeps(fitLevel('fit-01', 2, 1, 1000))
      .thenTheFitProgressDoesNotKeep(fitLevel('fit-01', 1, 1, 3000));
  });

  it('should_replace_the_stored_lines_score_when_a_higher_score_is_saved', async () => {
    const api = new SaveProgressTestingApi().givenALinesResultIsSaved(scoreResult(LINES, 36));

    await api.whenALinesResultIsSaved(scoreResult(LINES, 40));
    await api.thenTheProgressIsReadAfterARestart();

    api.thenTheLinesProgressKeeps(highScore(40)).thenTheLinesProgressDoesNotKeep(highScore(36));
  });

  it('should_keep_the_existing_high_score_when_a_tied_score_is_saved', async () => {
    const api = new SaveProgressTestingApi().givenALinesResultIsSaved(scoreResult(LINES, 36));

    await api.whenALinesResultIsSaved(scoreResult(LINES, 36));
    await api.thenTheProgressIsReadAfterARestart();

    api
      .thenTheAnswersAre(Result.success({ newRecord: false }))
      .thenTheLinesProgressKeeps(highScore(36));
  });

  it('should_keep_the_original_record_when_a_level_result_is_tied_in_every_ranking_field', async () => {
    const api = new SaveProgressTestingApi().givenTheSavedResults(
      fitResult(1, 3000, 17),
      scoreResult(LINES, 0),
    );

    await api.whenAFitResultIsSaved(fitResult(1, 3000, 93));
    await api.thenTheProgressIsReadAfterARestart();

    api
      .thenTheAnswersAre(Result.success({ newRecord: false }))
      .thenTheFitProgressKeeps(fitLevel('fit-01', 1, 1, 3000, 17))
      .thenTheFitProgressDoesNotKeep(fitLevel('fit-01', 1, 1, 3000, 93));
  });

  it('should_rank_fewer_moves_first_when_level_results_have_equal_stars', async () => {
    const api = new SaveProgressTestingApi().givenAFitResultIsSaved(fitResult(3, 3000));

    await api.whenAFitResultIsSaved(fitResult(2, 5000));
    await api.thenTheProgressIsReadAfterARestart();

    api
      .thenTheNewRecordAnswersAre(true)
      .thenTheFitProgressKeeps(fitLevel('fit-01', 0, 2, 5000))
      .thenTheFitProgressDoesNotKeep(fitLevel('fit-01', 0, 3, 3000));
  });

  it('should_rank_shorter_time_first_when_level_results_have_equal_stars_and_moves', async () => {
    const api = new SaveProgressTestingApi().givenAFitResultIsSaved(fitResult(1, 4000));

    await api.whenAFitResultIsSaved(fitResult(1, 3000));
    await api.thenTheProgressIsReadAfterARestart();

    api
      .thenTheNewRecordAnswersAre(true)
      .thenTheFitProgressKeeps(fitLevel('fit-01', 1, 1, 3000))
      .thenTheFitProgressDoesNotKeep(fitLevel('fit-01', 1, 1, 4000));
  });

  // RES-03, issue #294: the answer says when the progress keeps the result as a new record, so the
  // result sign shows «¡Nuevo récord!» and its confetti. One more star wins a level, and a higher
  // score wins the high score.
  it('should_answer_new_record_true_when_save_progress_saves_a_first_fit_result', async () => {
    const api = new SaveProgressTestingApi();

    await api.whenAFitResultIsSaved(fitResult(1, 3000));

    api.thenTheAnswersAre(Result.success({ newRecord: true }));
  });

  it('should_answer_new_record_true_when_save_progress_saves_its_first_positive_lines_score', async () => {
    const api = new SaveProgressTestingApi();

    await api.whenALinesResultIsSaved(scoreResult(LINES, 36));

    api.thenTheAnswersAre(Result.success({ newRecord: true }));
  });

  it('should_answer_new_record_true_when_save_progress_saves_a_better_fit_result', async () => {
    const api = new SaveProgressTestingApi().givenAFitResultIsSaved(fitResult(1, 3000));

    await api.whenAFitResultIsSaved(fitResult(1, 1000));

    api.thenTheNewRecordAnswersAre(true);
  });

  it('should_answer_new_record_true_when_save_progress_saves_a_better_lines_score', async () => {
    const api = new SaveProgressTestingApi().givenALinesResultIsSaved(scoreResult(LINES, 36));

    await api.whenALinesResultIsSaved(scoreResult(LINES, 40));

    api.thenTheNewRecordAnswersAre(true);
  });

  // RES-03, issue #294: a worse result and a tie keep the stored record, so neither is a new
  // record.
  it('should_answer_new_record_false_when_save_progress_saves_a_worse_fit_result', async () => {
    const api = new SaveProgressTestingApi().givenAFitResultIsSaved(fitResult(1, 3000));

    await api.whenAFitResultIsSaved(fitResult(2, 1000));

    api.thenTheAnswersAre(Result.success({ newRecord: false }));
  });

  it('should_answer_new_record_false_when_save_progress_saves_a_worse_lines_score', async () => {
    const api = new SaveProgressTestingApi().givenALinesResultIsSaved(scoreResult(LINES, 36));

    await api.whenALinesResultIsSaved(scoreResult(LINES, 20));

    api.thenTheAnswersAre(Result.success({ newRecord: false }));
  });

  it('should_answer_new_record_false_when_a_tied_lines_score_follows_a_worse_score', async () => {
    const api = new SaveProgressTestingApi()
      .givenALinesResultIsSaved(scoreResult(LINES, 36))
      .givenALinesResultIsSaved(scoreResult(LINES, 20));

    await api.whenALinesResultIsSaved(scoreResult(LINES, 36));
    await api.thenTheProgressIsReadAfterARestart();

    api
      .thenTheAnswersAre(Result.success({ newRecord: false }))
      .thenTheLinesProgressKeeps(highScore(36))
      .thenTheLinesProgressDoesNotKeep(highScore(20));
  });

  // RES-03, issue #294: the score sign shows a best of 0 when nothing is stored (#678), so a first
  // game that scores nothing is no new record, in Lines and in Merge. A first score above 0 is one.
  it('should_answer_new_record_false_when_save_progress_saves_a_first_lines_score_of_zero', async () => {
    const api = new SaveProgressTestingApi();

    await api.whenALinesResultIsSaved(scoreResult(LINES, 0));

    api.thenTheAnswersAre(Result.success({ newRecord: false }));
  });

  it('should_answer_new_record_false_when_save_progress_saves_a_first_merge_score_of_zero', async () => {
    const api = new SaveProgressTestingApi();

    await api.whenAMergeResultIsSaved(scoreResult(MERGE, 0));

    api.thenTheAnswersAre(Result.success({ newRecord: false }));
  });

  it('should_answer_new_record_true_when_save_progress_saves_a_positive_merge_score_after_zero', async () => {
    const api = new SaveProgressTestingApi().givenAMergeResultIsSaved(scoreResult(MERGE, 0));

    await api.whenAMergeResultIsSaved(scoreResult(MERGE, 8));

    api.thenTheNewRecordAnswersAre(true);
  });

  // RES-03, issue #294: Merge keeps its high score as Lines does.
  it('should_answer_new_record_true_when_save_progress_saves_its_first_positive_merge_score', async () => {
    const api = new SaveProgressTestingApi();

    await api.whenAMergeResultIsSaved(scoreResult(MERGE, 50));

    api.thenTheNewRecordAnswersAre(true);
  });

  it('should_answer_new_record_false_when_save_progress_saves_a_lower_merge_score', async () => {
    const api = new SaveProgressTestingApi().givenAMergeResultIsSaved(scoreResult(MERGE, 50));

    await api.whenAMergeResultIsSaved(scoreResult(MERGE, 30));

    api.thenTheAnswersAre(Result.success({ newRecord: false }));
  });

  it('should_answer_no_new_record_when_a_tied_merge_score_follows_a_lower_score', async () => {
    const api = new SaveProgressTestingApi()
      .givenAMergeResultIsSaved(scoreResult(MERGE, 50))
      .givenAMergeResultIsSaved(scoreResult(MERGE, 30));

    await api.whenAMergeResultIsSaved(scoreResult(MERGE, 50));

    api.thenTheAnswersAre(Result.success({ newRecord: false }));
  });

  it('should_answer_new_record_true_when_save_progress_saves_a_higher_merge_score', async () => {
    const api = new SaveProgressTestingApi()
      .givenAMergeResultIsSaved(scoreResult(MERGE, 50))
      .givenAMergeResultIsSaved(scoreResult(MERGE, 30))
      .givenAMergeResultIsSaved(scoreResult(MERGE, 50));

    await api.whenAMergeResultIsSaved(scoreResult(MERGE, 80));

    api.thenTheNewRecordAnswersAre(true);
  });

  // RES-03, issue #294: a level result is a new record by the order of DS-4 and DS-12. The first
  // result is one; then more stars, or fewer moves on equal stars, or less time on equal moves
  // (Fit). A tie and a worse result are not.
  it('should_answer_new_record_true_when_save_progress_saves_a_first_sort_result', async () => {
    const api = new SaveProgressTestingApi();

    await api.whenASortResultIsSaved(sortResult(5));

    api.thenTheNewRecordAnswersAre(true);
  });

  it('should_answer_new_record_true_when_save_progress_saves_a_sort_result_with_more_stars', async () => {
    const api = new SaveProgressTestingApi()
      .givenASortResultIsSaved(sortResult(5))
      .givenASortResultIsSaved(sortResult(4))
      .givenASortResultIsSaved(sortResult(4))
      .givenASortResultIsSaved(sortResult(6));

    await api.whenASortResultIsSaved(sortResult(3));

    api.thenTheAnswersAre(Result.success({ newRecord: true }));
  });

  it('should_answer_new_record_true_when_save_progress_saves_a_sort_result_with_fewer_moves', async () => {
    const api = new SaveProgressTestingApi().givenASortResultIsSaved(sortResult(5));

    await api.whenASortResultIsSaved(sortResult(4));

    api.thenTheNewRecordAnswersAre(true);
  });

  it('should_answer_new_record_false_when_save_progress_saves_a_tied_sort_result', async () => {
    const api = new SaveProgressTestingApi()
      .givenASortResultIsSaved(sortResult(5))
      .givenASortResultIsSaved(sortResult(4));

    await api.whenASortResultIsSaved(sortResult(4));

    api.thenTheAnswersAre(Result.success({ newRecord: false }));
  });

  it('should_answer_new_record_false_when_save_progress_saves_a_sort_result_with_fewer_stars', async () => {
    const api = new SaveProgressTestingApi().givenASortResultIsSaved(sortResult(5));

    await api.whenASortResultIsSaved(sortResult(6));

    api.thenTheAnswersAre(Result.success({ newRecord: false }));
  });

  it('should_answer_new_record_true_when_save_progress_saves_a_fit_result_with_faster_time', async () => {
    const api = new SaveProgressTestingApi().givenAFitResultIsSaved(fitResult(1, 3000));

    await api.whenAFitResultIsSaved(fitResult(1, 2500));

    api.thenTheNewRecordAnswersAre(true);
  });

  it('should_answer_new_record_false_when_save_progress_saves_a_tied_fit_result', async () => {
    const api = new SaveProgressTestingApi()
      .givenAFitResultIsSaved(fitResult(1, 3000))
      .givenAFitResultIsSaved(fitResult(1, 2500));

    await api.whenAFitResultIsSaved(fitResult(1, 2500));

    api.thenTheAnswersAre(Result.success({ newRecord: false }));
  });

  // No exception leaves `execute()` (decision 28).
  it('should_give_a_save_failed_failure_and_save_nothing_when_the_store_refuses_the_save', async () => {
    const refusal = new Error('The device storage is full.');

    const api = await new SaveProgressTestingApi()
      .givenAStoreThatRefusesEverySave(refusal)
      .whenALinesResultIsSaved(scoreResult(LINES, 36));

    api
      .thenItFailsWith('save-failed')
      .thenTheFailureMessageIs('The device storage is full.')
      .thenTheCauseIs(refusal)
      .thenNothingIsSavedFor(LINES);
  });

  // The use case never writes over the saved progress of a user that it cannot read (MRG-06 sets
  // aside only the anonymous record).
  it('should_give_a_save_failed_failure_and_keep_the_saved_text_when_the_saved_progress_of_a_user_is_not_valid', async () => {
    const api = await new SaveProgressTestingApi()
      .givenTheSavedText(LINES, '{"version":2}', ADA)
      .whenALinesResultIsSaved(scoreResult(LINES, 36));

    api
      .thenItFailsWith('save-failed')
      .thenTheCauseIsAn(RangeError)
      .thenTheSavedTextIs(LINES, '{"version":2}', ADA);
  });

  // Issue #581: a later app can save another version. The text has every part of version 1, so
  // only the version tells it apart, and the use case keeps it.
  it('should_give_a_save_failed_failure_and_keep_the_saved_text_when_the_saved_progress_of_a_user_has_another_version', async () => {
    const saved = '{"version":2,"highScore":{"score":10},"levels":[]}';

    const api = await new SaveProgressTestingApi()
      .givenTheSavedText(LINES, saved, ADA)
      .whenALinesResultIsSaved(scoreResult(LINES, 36));

    api
      .thenItFailsWith('save-failed')
      .thenTheCauseIsAn(RangeError)
      .thenTheSavedTextIs(LINES, saved, ADA);
  });

  // Issues #496 and #581: the saved text comes from the device. A negative star count is a broken
  // value, so the use case keeps the text.
  it('should_give_a_save_failed_failure_and_keep_the_saved_text_when_a_saved_star_count_of_a_user_is_negative', async () => {
    const saved =
      '{"version":1,"levels":[{"score":0,"levelId":"fit-01","stars":-1,"moves":2,"elapsedMs":1000}]}';

    const api = await new SaveProgressTestingApi()
      .givenTheSavedText(FIT, saved, ADA)
      .whenAFitResultIsSaved(fitResult(1, 3000));

    api
      .thenItFailsWith('save-failed')
      .thenTheCauseIsAn(RangeError)
      .thenTheSavedTextIs(FIT, saved, ADA);
  });

  // Issue #581: a saved text that is not JSON is no progress either, so the use case keeps it.
  it('should_give_a_save_failed_failure_and_keep_the_saved_text_when_the_saved_progress_of_a_user_is_not_json', async () => {
    const api = await new SaveProgressTestingApi()
      .givenTheSavedText(LINES, 'not json', ADA)
      .whenALinesResultIsSaved(scoreResult(LINES, 36));

    api
      .thenItFailsWith('save-failed')
      .thenTheCauseIsAn(SyntaxError)
      .thenTheSavedTextIs(LINES, 'not json', ADA);
  });

  // Issue #372: the progress of a game refuses a result of another game. So the use case
  // gives a `save-failed` failure before it saves anything, and the store keeps its progress.
  describe('with a result of another game', () => {
    const saved = () =>
      new SaveProgressTestingApi().givenTheSavedResults(fitResult(1, 3000), scoreResult(LINES, 36));
    // A Sort play of a level with the id of the Fit level.
    const sortPlay = ProgressMother.levelResult(SORT, 'fit-01', 1, 1000);
    const mergePlay = scoreResult(MERGE, 900);

    it('should_give_save_failed_when_the_fit_progress_gets_a_sort_result', async () => {
      const api = await saved().whenAFitResultIsSaved(sortPlay);

      api.thenItFailsWith('save-failed').thenTheCauseIsAn(RangeError);
    });

    it('should_keep_the_fit_progress_when_it_gets_a_sort_result', async () => {
      const api = await saved().whenAFitResultIsSaved(sortPlay);
      await api.thenTheProgressIsReadAfterARestart();

      api
        .thenTheNotedTextIsKept(FIT)
        .thenTheFitProgressKeeps(fitLevel('fit-01', 1, 1, 3000))
        .thenTheFitProgressDoesNotKeep(fitLevel('fit-01', 2, 1, 1000));
    });

    it('should_give_save_failed_when_the_lines_progress_gets_a_merge_result', async () => {
      const api = await saved().whenALinesResultIsSaved(mergePlay);

      api.thenItFailsWith('save-failed').thenTheCauseIsAn(RangeError);
    });

    it('should_keep_the_lines_progress_when_it_gets_a_merge_result', async () => {
      const api = await saved().whenALinesResultIsSaved(mergePlay);
      await api.thenTheProgressIsReadAfterARestart();

      api
        .thenTheNotedTextIsKept(LINES)
        .thenTheLinesProgressKeeps(highScore(36))
        .thenTheLinesProgressDoesNotKeep(highScore(900));
    });
  });
});

// Issue #496: `SaveProgress` takes the result of a finished game from the screen. A Fit level
// counts its stars by the moves and the time, so a result with no time or no moves gives
// `save-failed` with the text of the check, and the store keeps no progress.
describe('SaveProgress of a level result with no moves or no time', () => {
  it.each([
    {
      result: fitResult(1),
      message: 'A timed level counts its stars only with the time of the play.',
    },
    {
      result: ProgressMother.endlessResult(FIT, 0),
      message: 'An endless result has no moves, so no level counts its stars.',
    },
  ])(
    'should_give_save_failed_and_keep_no_progress_when_a_timed_level_gets_a_result_with_no_time_or_moves',
    async ({ result, message }) => {
      const api = await new SaveProgressTestingApi().whenAFitResultIsSaved(result);

      api.thenItFailsWith('save-failed').thenTheFailureMessageIs(message);
      await api.thenTheProgressIsReadAfterARestart();
      api.thenThereIsNoFitProgress();
    },
  );
});

// Issue #635: one contract `IProgressModel.record()` serves both models, and a wrong pair of result
// and model fails when the result is saved and writes nothing (decision 31 of the class diagram).
// This is the other pair: the model of a game with no levels gets the result of a level.
describe('SaveProgress of a level result in a game with no levels', () => {
  it('should_give_save_failed_and_keep_no_progress_when_a_game_with_no_levels_gets_a_level_result', async () => {
    const result = ProgressMother.levelResult(LINES, 'lines-01', 3, undefined, 36);

    const api = await new SaveProgressTestingApi().whenALinesResultIsSaved(result);

    api
      .thenItFailsWith('save-failed')
      .thenTheFailureMessageIs('A high score has no level id.')
      .thenNothingIsSavedFor(LINES);
  });
});
