/** @jest-environment node */
import { FigureMother } from '../support/mothers/figure-mother';
import { GameIdMother } from '../support/mothers/game-id-mother';
import { SessionMother } from '../support/mothers/session-mother';
import { RedoSavedGameTestingApi } from '../support/testing-api/saved-game/redo-saved-game-testing-api';
import {
  SavedGameTestingApi,
  savedGameTextOf,
} from '../support/testing-api/saved-game/saved-game-testing-api';

// Issue #529 (SAV-05 to SAV-08): a game with no levels keeps its pending score in its saved game
// while it is in progress. The tests run the use cases of a real composition root over the
// real repositories. Only the key-value store, the secure store, the backend transport, the clock
// and the logger are doubles. A restart builds a new root over the same stores.

afterEach(() => jest.restoreAllMocks());

const merge = () => new SavedGameTestingApi();

// Record texts with no pending score that the app can read.
const BROKEN_RECORDS = [
  'not json',
  'null',
  '[90]',
  '{"version":1}',
  '{"version":1,"pendingScore":"90"}',
  '{"version":1,"pendingScore":-1}',
];

describe('ApplyMove, UndoMove and RedoMove keep the pending score (SAV-05)', () => {
  it('should_keep_the_pending_score_when_a_move_is_accepted', async () => {
    const api = merge().givenAGameInProgress();

    await api.whenAMoveIsPlayed();

    api
      .thenNoSaveFailureIsAnswered()
      .thenTheSavedPendingScoreIsTheShownScore()
      .thenTheStoredHighScoreIs(undefined);
  });

  it('should_write_nothing_when_the_rules_reject_a_move', async () => {
    const api = new SavedGameTestingApi(GameIdMother.lines()).givenAStartedGame();

    await api.whenAMoveOffTheBoardIsPlayed();

    api.thenItFailsWith('move-rejected').thenTheSavedGameTextIs(undefined);
  });

  it('should_write_nothing_when_there_is_no_move_to_undo', async () => {
    const api = merge().givenAStartedGame();

    await api.whenTheMoveIsUndone();

    api.thenItFailsWith('nothing-to-undo').thenTheSavedGameTextIs(undefined);
  });

  it('should_load_the_score_without_the_undone_points_when_a_slide_is_undone_before_a_restart', async () => {
    const api = merge()
      .givenAGameWithAScoringSlideAhead()
      .givenTheScoringSlideIsPlayedAndUndone()
      .givenTheScoreBeforeTheSlideIsNoted()
      .givenTheAppHasRestarted();

    await api.whenTheProgressIsLoaded();

    api.thenTheLoadedHighScoreMatchesTheNotedSlideScore();
  });

  it('should_write_the_saved_game_when_an_undone_move_is_redone', async () => {
    const api = await new RedoSavedGameTestingApi()
      .givenAPlayedAndUndoneMove()
      .whenTheMoveIsRedone();

    api.thenItSucceeds().thenTheRedoIsWrittenInTheSavedGame();
  });

  it('should_succeed_with_a_save_failure_when_the_store_refuses_the_record_write', async () => {
    const api = merge().givenTheStoreRefusesTheWritesOf('saved-game:').givenAStartedGame();

    await api.whenAMoveIsPlayed();

    api.thenItSucceeds().thenTheAnswerCarriesASaveFailure().thenTheSavedGameTextIs(undefined);
  });

  it('should_write_the_save_failure_in_the_log_when_the_store_refuses_the_record_write', async () => {
    const api = merge().givenTheStoreRefusesTheWritesOf('saved-game:').givenAStartedGame();

    await api.whenAMoveIsPlayed();

    api.thenTheLastLogEntryOfCarriesTheSaveFailure('ApplyMove');
  });

  // The known limit of #529: the record keeps the score of before the undo.
  it('should_succeed_and_keep_the_older_score_when_the_write_after_an_undo_is_refused', async () => {
    const api = merge()
      .givenAGameInProgress()
      .givenTheScoreOfTheGameIsNoted()
      .givenTheStoreRefusesTheWritesOf('saved-game:');

    await api.whenTheMoveIsUndone();

    api
      .thenItSucceeds()
      .thenTheAnswerCarriesASaveFailure()
      .thenTheSavedPendingScoreMatchesTheNotedScore();
  });

  it('should_write_the_scores_in_the_order_of_the_actions_when_an_earlier_write_is_slow', async () => {
    const api = merge()
      .givenAGameWithAScoringSlideAhead()
      .givenTheScoreBeforeTheSlideIsNoted()
      .givenTheWriteOfTheScoringSlideIsSlow();

    await api.whenTheMoveIsUndoneBeforeTheWriteEnds();

    api
      .thenTheCallsEndedInTheOrder('slide', 'undo')
      .thenTheSavedPendingScoreMatchesTheNotedSlideScore();
  });

  it('should_answer_the_ending_move_after_the_earlier_writes_when_one_still_runs', async () => {
    const api = merge()
      .givenAGameThatEndsOnItsSecondSlide()
      .givenAStartedGame()
      .givenTheWriteOfTheFirstSlideIsSlow();

    await api.whenTheLastSlideIsPlayedBeforeTheWriteEnds();

    api
      .thenTheCallsEndedInTheOrder('first', 'ending')
      .thenTheSavedGameHoldsTheScoreOfTheMoveBeforeTheEnd();
  });
});

describe('LoadProgress shows the pending score (SAV-06)', () => {
  it('should_load_the_pending_high_score_when_a_new_app_reads_the_store_during_a_merge_game', async () => {
    const api = merge()
      .givenAGameInProgress()
      .givenTheScoreOfTheGameIsNoted()
      .givenTheAppHasRestarted();

    await api.whenTheProgressIsLoaded();

    api.thenTheLoadedHighScoreMatchesTheNotedScore().thenTheStoredHighScoreIs(undefined);
  });

  it('should_keep_the_stored_high_score_when_it_exceeds_each_pending_score', async () => {
    const stored = await merge()
      .givenAStoredHighScore(500)
      .givenTheSavedGameText(savedGameTextOf(40))
      .givenTheSavedGameText(savedGameTextOf(90), FigureMother.square())
      .whenTheProgressIsLoaded();

    stored.thenTheLoadedHighScoreIs(500);
  });

  it('should_load_the_highest_pending_score_when_it_exceeds_the_stored_high_score', async () => {
    const api = await merge()
      .givenAStoredHighScore(50)
      .givenTheSavedGameText(savedGameTextOf(40))
      .givenTheSavedGameText(savedGameTextOf(90), FigureMother.square())
      .whenTheProgressIsLoaded();

    api.thenTheLoadedHighScoreIs(90).thenTheStoredHighScoreIs(50);
  });

  it('should_load_no_pending_score_of_the_anonymous_owner_when_a_user_is_signed_in', async () => {
    const api = await merge()
      .givenASignedInPlayer()
      .givenTheSavedGameText(savedGameTextOf(90))
      .whenTheProgressIsLoaded();

    api.thenTheLoadedHighScoreIs(undefined);
  });

  it('should_load_the_stored_high_score_when_the_saved_game_cannot_be_read', async () => {
    const api = await merge()
      .givenAStoredHighScore(50)
      .givenTheSavedGameText(savedGameTextOf(90))
      .givenTheSavedGamesCannotBeRead()
      .whenTheProgressIsLoaded();

    api.thenItSucceeds().thenTheLoadedHighScoreIs(50);
  });

  it.each(BROKEN_RECORDS)(
    'should_load_the_stored_high_score_when_the_record_is_broken',
    async (text) => {
      const api = merge().givenAStoredHighScore(50).givenTheSavedGameText(text);

      await api.whenTheProgressIsLoaded();

      api.thenTheLoadedHighScoreIs(50);
    },
  );
});

describe('a new game over a broken record (SAV-08)', () => {
  it.each(BROKEN_RECORDS)(
    'should_keep_the_progress_text_when_the_left_game_has_a_broken_record',
    async (text) => {
      const api = merge()
        .givenAStoredHighScore(50)
        .givenTheSavedGameText(text)
        .givenTheProgressTextIsNoted()
        .givenAStartedGame();

      await api.whenTheLeftGameIsEnded();

      api.thenItSucceeds().thenNoPendingSyncIsHandedBack().thenTheProgressTextIsAsNoted();
    },
  );

  it.each(BROKEN_RECORDS)(
    'should_keep_the_pending_score_of_the_new_game_when_its_move_replaces_a_broken_record',
    async (text) => {
      const api = merge()
        .givenAStoredHighScore(50)
        .givenTheSavedGameText(text)
        .givenAStartedGame()
        .givenTheLeftGameIsEnded();

      await api.whenAMoveIsPlayed();

      api.thenNoSaveFailureIsAnswered().thenTheSavedPendingScoreIsTheShownScore();
    },
  );
});

describe('a finished game and its saved game (SaveProgress, FinishGame)', () => {
  it('should_remove_the_record_when_the_result_of_a_finished_game_is_saved', async () => {
    const api = merge()
      .givenAStartedGame()
      .givenTheGameIsPlayedToItsEnd()
      .givenTheScoreOfTheGameIsNoted();

    await api.whenTheGameEnds();

    api.thenTheStoredHighScoreMatchesTheNotedScore().thenTheSavedGameTextIs(undefined);
  });

  it('should_keep_the_record_when_the_progress_write_is_refused', async () => {
    const api = merge()
      .givenAGameInProgress()
      .givenTheScoreOfTheGameIsNoted()
      .givenTheStoreRefusesTheWritesOf('progress:');

    await api.whenTheGameEnds();

    api.thenTheStoredHighScoreIs(undefined).thenTheSavedPendingScoreMatchesTheNotedScore();
  });

  it('should_leave_no_record_when_the_game_ends_while_the_write_of_a_move_is_slow', async () => {
    const api = merge().givenAGameInProgress().givenTheWriteOfAMoveIsSlow();

    await api.whenTheGameEndsBeforeTheWriteEnds();

    api.thenTheSavedGameTextIs(undefined);
  });

  it('should_keep_an_older_record_when_a_new_game_ends_before_that_score_reaches_the_progress', async () => {
    const api = merge()
      .givenTheSavedGameText(savedGameTextOf(900))
      .givenTheStoreRefusesTheWritesOf('progress:')
      .givenAGameInProgress()
      .givenTheScoreOfTheGameIsNoted()
      .givenTheStoreAcceptsTheWritesAgain();

    await api.whenTheGameEnds();

    api.thenTheStoredHighScoreMatchesTheNotedScore().thenTheSavedPendingScoreIs(900);
  });
});

describe('EndSavedGame records a left game (SAV-08)', () => {
  // A new run of the app, with a game that Ada left and its noted score.
  const leftByAda = () =>
    merge()
      .givenASignedInPlayer()
      .givenAGameInProgress()
      .givenTheScoreOfTheGameIsNoted()
      .givenTheAppHasRestarted();

  it('should_record_the_score_and_send_nothing_yet_when_the_left_game_is_ended', async () => {
    const api = leftByAda().givenAStartedGame();

    await api.whenTheLeftGameIsEnded();

    api
      .thenItSucceeds()
      .thenTheStoredHighScoreMatchesTheNotedScore(SessionMother.adaId())
      .thenAdaHasNoSavedGame()
      .thenTheSentHighScoresAre();
  });

  it('should_send_the_left_score_when_the_sync_of_the_ended_game_runs', async () => {
    const api = leftByAda().givenAStartedGame().givenTheLeftGameIsEnded();

    await api.whenThePendingSyncRuns();

    api.thenTheSentHighScoresIncludeTheNotedScore();
  });

  it('should_hand_back_no_sync_when_the_left_game_is_ended_again', async () => {
    const api = leftByAda().givenAStartedGame().givenTheLeftGameIsEnded();

    await api.whenTheLeftGameIsEnded();

    api.thenItSucceeds().thenNoPendingSyncIsHandedBack();
  });

  it('should_save_the_score_of_the_left_game_when_a_new_game_starts', async () => {
    const api = leftByAda();

    await api.whenANewGameStarts();

    api
      .thenItSucceeds()
      .thenTheScoreShownIs(0)
      .thenTheStoredHighScoreMatchesTheNotedScore(SessionMother.adaId())
      .thenAdaHasNoSavedGame()
      .thenAPendingSyncIsHandedBack();
  });

  it('should_send_the_left_score_when_the_sync_of_the_new_game_runs', async () => {
    const api = leftByAda().givenANewGameIsStarted();

    await api.whenThePendingSyncRuns();

    api.thenTheSentHighScoresIncludeTheNotedScore();
  });

  it('should_keep_the_record_and_start_the_new_game_when_the_left_score_cannot_be_saved', async () => {
    const api = merge()
      .givenAGameInProgress()
      .givenTheAppHasRestarted()
      .givenTheStoreRefusesTheWritesOf('progress:');

    await api.whenANewGameStarts();

    api
      .thenItSucceeds()
      .thenTheAnswerCarriesASaveFailure()
      .thenTheScoreShownIs(0)
      .thenTheStoredHighScoreIs(undefined);
    api.thenASavedGameIsKept();
  });

  it('should_keep_the_left_game_and_its_record_when_the_new_game_fails_to_start', async () => {
    const api = merge()
      .givenAGameInProgress()
      .givenTheScoreOfTheGameIsNoted()
      .givenTheAppHasRestarted()
      .givenAStartedGame();

    await api.whenANewGameOfAMissingLevelStarts();

    api.thenItFailsWith('level-not-found').thenTheStoredHighScoreIs(undefined);
    api.thenASavedGameIsKept().thenTheSavedPendingScoreMatchesTheNotedScore();
  });

  it('should_write_the_next_move_when_the_store_cannot_read_the_record_that_the_running_game_wrote', async () => {
    const api = merge().givenAGameInProgress().givenTheSavedGamesCannotBeRead();

    await api.whenAMoveIsPlayed();

    api.thenItSucceeds().thenNoSaveFailureIsAnswered().thenASavedGameIsKept();
  });

  it('should_remove_the_record_when_the_game_ends_and_the_store_cannot_read_the_record_that_it_wrote', async () => {
    const api = merge().givenAGameInProgress().givenTheSavedGamesCannotBeRead();

    await api.whenTheGameEnds();

    api.thenTheSavedGameTextIs(undefined);
  });

  it('should_record_the_score_when_the_player_opens_the_game_again_in_the_same_run', async () => {
    const api = merge().givenAGameInProgress().givenTheScoreOfTheGameIsNoted().givenAStartedGame();

    await api.whenTheLeftGameIsEnded();

    api.thenTheStoredHighScoreMatchesTheNotedScore().thenTheSavedGameTextIs(undefined);
  });

  // Issue #619: one owner read picks the record and the progress that saves its score.
  it('should_save_the_left_score_in_the_progress_of_the_record_owner_when_a_later_owner_read_answers_the_anonymous_owner', async () => {
    const api = merge()
      .givenASignedInPlayer()
      .givenTheSavedGameTextOfAda(savedGameTextOf(900))
      .givenAStartedGame()
      .givenTheSessionReadFailsAfterOneMoreRead();

    await api.whenTheLeftGameIsEnded();

    api
      .thenItSucceeds()
      .thenTheStoredHighScoreIs(900, SessionMother.adaId())
      .thenTheStoredHighScoreIs(undefined)
      .thenAdaHasNoSavedGame();
  });

  it('should_keep_the_record_of_the_running_game_when_no_game_was_left', async () => {
    const api = merge().givenAGameInProgress().givenTheScoreOfTheGameIsNoted();

    await api.whenTheLeftGameIsEnded();

    api
      .thenNoPendingSyncIsHandedBack()
      .thenTheStoredHighScoreIs(undefined)
      .thenTheSavedPendingScoreMatchesTheNotedScore();
  });

  // A new game over a left score that the progress refuses.
  const overARefusedScore = () =>
    merge()
      .givenTheSavedGameText(savedGameTextOf(900_000))
      .givenTheStoreRefusesTheWritesOf('progress:')
      .givenAStartedGame();

  it('should_fail_with_save_failed_when_the_progress_refuses_the_left_score', async () => {
    const api = overARefusedScore();

    await api.whenTheLeftGameIsEnded();

    api.thenItFailsWith('save-failed');
  });

  it('should_answer_a_save_failure_again_when_a_later_move_cannot_save_the_left_score', async () => {
    const api = overARefusedScore().givenTheLeftGameCannotBeEnded().givenAPlayedMove();

    await api.whenAMoveIsPlayed();

    api.thenItSucceeds().thenTheAnswerCarriesASaveFailure();
  });

  it('should_keep_the_old_score_when_the_left_game_cannot_be_saved_and_the_new_game_plays_to_its_end', async () => {
    const api = overARefusedScore().givenTheLeftGameCannotBeEnded().givenTheGameIsPlayedToItsEnd();

    await api.whenTheGameEnds();

    api.thenTheStoredHighScoreIs(undefined).thenTheSavedPendingScoreIs(900_000);
  });

  // The progress refused the left score of Ada, and it accepts the next write.
  const acceptedAgain = () =>
    merge()
      .givenASignedInPlayer()
      .givenTheSavedGameTextOfAda(savedGameTextOf(900))
      .givenTheStoreRefusesTheWritesOf('progress:')
      .givenAStartedGame()
      .givenTheLeftGameCannotBeEnded()
      .givenTheStoreAcceptsTheWritesAgain();

  it('should_record_the_left_score_and_hand_back_a_sync_when_a_later_move_can_save_it', async () => {
    const api = acceptedAgain();

    await api.whenAMoveIsPlayed();

    api
      .thenNoSaveFailureIsAnswered()
      .thenTheStoredHighScoreIs(900, SessionMother.adaId())
      .thenTheSavedPendingScoreIsTheShownScore(SessionMother.adaId())
      .thenAPendingSyncIsHandedBack();
  });

  it('should_send_the_left_score_when_the_sync_of_the_later_move_runs', async () => {
    const api = acceptedAgain().givenAPlayedMove();

    await api.whenThePendingSyncRuns();

    api.thenTheSentHighScoresAre(900);
  });

  it('should_record_the_left_score_before_the_new_game_writes_when_that_save_is_slow', async () => {
    const api = merge()
      .givenTheSavedGameText(savedGameTextOf(900))
      .givenAStartedGame()
      .givenTheSaveOfTheLeftScoreIsSlow();

    await api.whenAMoveIsPlayedBeforeTheWriteEnds();

    api.thenTheStoredHighScoreIs(900).thenTheSavedPendingScoreIsTheShownScore();
  });

  // Later versions of the record keep `pendingScore` with this name and meaning.
  it('should_record_the_pending_score_when_the_other_parts_of_the_record_are_unknown', async () => {
    const api = merge()
      .givenTheSavedGameText('{"version":9,"pendingScore":900,"actions":0}')
      .givenAStartedGame();

    await api.whenTheLeftGameIsEnded();

    api.thenTheStoredHighScoreIs(900).thenTheSavedGameTextIs(undefined);
  });

  it('should_fail_with_save_failed_when_the_record_of_the_left_game_cannot_be_read', async () => {
    const api = merge()
      .givenTheSavedGameText(savedGameTextOf(900))
      .givenTheSavedGamesCannotBeRead()
      .givenAStartedGame();

    await api.whenTheLeftGameIsEnded();

    api.thenItFailsWith('save-failed');
  });

  it('should_play_and_write_over_nothing_when_the_record_cannot_be_read', async () => {
    const api = merge()
      .givenTheSavedGameText(savedGameTextOf(900))
      .givenTheSavedGamesCannotBeRead()
      .givenAStartedGame()
      .givenTheLeftGameCannotBeEnded();

    await api.whenAMoveIsPlayed();

    api.thenItSucceeds().thenTheAnswerCarriesASaveFailure().thenTheSavedPendingScoreIs(900);
  });
});

describe('SyncProgress sends no pending score (SAV-07)', () => {
  // The record of no account is on another figure than the game that plays, so only the sync
  // is under test. A record of the same figure moves to the user at the sign-in (SAV-17, #532).
  const withARecordOfNoAccount = () =>
    merge()
      .givenAStoredHighScore(50)
      .givenTheSavedGameText(savedGameTextOf(900), FigureMother.square());
  // The three games with no local progress send an empty progress (SYN-03, #468).
  const SENT_BY_THE_SIGN_IN = [undefined, undefined, undefined, 50];

  it('should_send_no_pending_score_when_a_sign_in_syncs', async () => {
    const api = withARecordOfNoAccount();

    await api.whenThePlayerSignsIn();

    api.thenTheSentHighScoresAre(...SENT_BY_THE_SIGN_IN);
  });

  it('should_send_no_pending_score_when_another_finished_game_syncs', async () => {
    const api = withARecordOfNoAccount()
      .givenThePlayerSignsIn()
      .givenTheSavedGameTextOfAda(savedGameTextOf(800), FigureMother.square())
      .givenAGameInProgress();

    await api.whenTheGameEnds();

    // The finished game scores less than the stored 50.
    api.thenTheSentHighScoresAre(...SENT_BY_THE_SIGN_IN, 50);
  });

  it('should_save_nothing_of_the_loaded_score_when_the_progress_is_loaded_with_a_pending_score', async () => {
    const api = merge()
      .givenAStoredHighScore(50)
      .givenTheSavedGameText(savedGameTextOf(900))
      .givenTheProgressTextIsNoted();

    await api.whenTheProgressIsLoaded();

    api
      .thenTheLoadedHighScoreIs(900)
      .thenTheProgressTextIsAsNoted()
      .thenTheSavedGameTextIs(savedGameTextOf(900));
  });
});
