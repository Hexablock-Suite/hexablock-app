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

describe('ApplyMove, UndoMove and RedoMove keep the pending score (SAV-05)', () => {
  it('should_keep_the_pending_score_when_a_move_is_accepted', async () => {
    const api = await merge().givenAGameInProgress().whenAMoveIsPlayed();

    api
      .givenTheShownScoreIsNoted()
      .thenNoSaveFailureIsAnswered()
      .thenTheSavedPendingScoreMatchesTheNotedScore();
    api.thenTheStoredHighScoreIs(undefined);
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
    const api = merge().givenAGameWithAScoringSlideAhead();
    await api.whenTheMoveIsPlayedAgainAndUndone();
    api.givenTheScoreBeforeTheSlideIsNoted();

    await api.whenTheAppRestarts();
    await api.whenTheProgressIsLoaded();

    api.thenTheLoadedHighScoreMatchesTheNotedSlideScore();
  });

  it('should_write_the_pending_score_when_a_move_is_undone_and_redone', async () => {
    const api = await new RedoSavedGameTestingApi()
      .givenAPlayedAndUndoneMove()
      .whenTheMoveIsRedone();

    api.thenItSucceeds().thenTheSavedGameWasWritten(3);
  });

  it('should_succeed_with_save_failure_in_the_log_entry_when_the_store_refuses_the_record_write', async () => {
    const api = merge().givenTheStoreRefusesTheWritesOf('saved-game:');
    await api.whenTheGameStarts();

    await api.whenAMoveIsPlayed();

    api
      .thenItSucceeds()
      .thenTheAnswerCarriesASaveFailure()
      .thenTheLastLogEntryOfCarriesTheSaveFailure('ApplyMove')
      .thenTheSavedGameTextIs(undefined);
  });

  // The known limit of #529: the record keeps the score of before the undo.
  it('should_succeed_and_keep_the_older_score_when_the_write_after_an_undo_is_refused', async () => {
    const api = merge().givenAGameInProgress();
    await api.whenAMoveIsPlayed();
    api.givenTheShownScoreIsNoted();

    await api.givenTheStoreRefusesTheWritesOf('saved-game:').whenTheMoveIsUndone();

    api
      .thenItSucceeds()
      .thenTheAnswerCarriesASaveFailure()
      .thenTheSavedPendingScoreMatchesTheNotedScore();
  });

  it('should_write_the_scores_in_the_order_of_the_actions_when_an_earlier_write_is_slow', async () => {
    const api = merge().givenAGameWithAScoringSlideAhead().givenTheScoreBeforeTheSlideIsNoted();

    await api.whenTheScoringSlideIsUndoneWhileItsWriteIsSlow();

    api
      .thenTheCallsEndedInTheOrder('slide', 'undo')
      .thenTheSavedPendingScoreMatchesTheNotedSlideScore();
  });

  it('should_answer_the_ending_move_after_the_earlier_writes_when_one_still_runs', async () => {
    const probe = await merge().whenTheGameStarts();
    await probe.whenTheGameIsPlayedToItsEnd();
    probe.givenThePlayedMovesAreNoted();

    const api = await merge().whenTheLastTwoMovesArePlayedWhileTheFirstWriteIsSlowFrom(probe);

    api
      .thenTheCallsEndedInTheOrder('first', 'ending')
      .thenTheSavedGameHoldsTheScoreOfTheMoveBeforeTheEnd();
  });
});

describe('LoadProgress shows the pending score (SAV-06)', () => {
  it('should_load_the_pending_high_score_when_a_new_app_reads_the_store_during_a_merge_game', async () => {
    const api = merge().givenAGameInProgress();
    await api.whenAMoveIsPlayed();
    api.givenTheShownScoreIsNoted();

    await api.whenTheAppRestarts();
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

  it.each([
    'not json',
    'null',
    '[90]',
    '{"version":1}',
    '{"version":1,"pendingScore":"90"}',
    '{"version":1,"pendingScore":-1}',
  ])('should_load_the_map_and_keep_the_progress_text_when_the_record_is_broken', async (text) => {
    const api = merge()
      .givenAStoredHighScore(50)
      .givenTheSavedGameText(text)
      .givenTheProgressTextIsNoted();
    await api.whenTheProgressIsLoaded();
    api.thenTheLoadedHighScoreIs(50);

    await api.whenTheGameStarts();
    api.thenItSucceeds();
    await api.whenTheLeftGameIsEnded();
    api.thenItSucceeds().thenNoPendingSyncIsHandedBack().thenTheProgressTextIsAsNoted();
    await api.whenAMoveIsPlayed();

    api
      .givenTheShownScoreIsNoted()
      .thenNoSaveFailureIsAnswered()
      .thenTheSavedPendingScoreMatchesTheNotedScore();
  });
});

describe('a finished game and its saved game (SaveProgress, FinishGame)', () => {
  it('should_remove_the_record_when_the_result_of_a_finished_game_is_saved', async () => {
    const api = merge();
    await api.whenTheGameStarts();
    await api.whenTheGameIsPlayedToItsEnd();
    api.givenTheShownScoreIsNoted();
    api.thenASavedGameIsKept();

    await api.whenTheGameEnds();

    api.thenTheStoredHighScoreMatchesTheNotedScore().thenTheSavedGameTextIs(undefined);
  });

  it('should_keep_the_record_when_the_progress_write_is_refused', async () => {
    const api = merge().givenAGameInProgress();
    await api.whenAMoveIsPlayed();
    api.givenTheShownScoreIsNoted();

    await api.givenTheStoreRefusesTheWritesOf('progress:').whenTheGameEnds();

    api.thenTheStoredHighScoreIs(undefined).thenTheSavedPendingScoreMatchesTheNotedScore();
  });

  it('should_leave_no_record_when_the_game_ends_while_the_write_of_a_move_is_slow', async () => {
    const api = merge().givenAGameInProgress();

    await api.whenTheGameEndsWhileTheWriteOfAMoveIsSlow();

    api.thenTheSavedGameTextIs(undefined);
  });

  it('should_keep_an_older_record_when_a_new_game_ends_before_that_score_reaches_the_progress', async () => {
    const api = merge()
      .givenTheSavedGameText(savedGameTextOf(900))
      .givenTheStoreRefusesTheWritesOf('progress:');
    await api.whenTheGameStarts();
    await api.whenAMoveIsPlayed();

    await api.givenTheStoreAcceptsTheWritesAgain().whenTheGameEnds();

    api
      .givenTheShownScoreIsNoted()
      .thenTheStoredHighScoreMatchesTheNotedScore()
      .thenTheSavedPendingScoreIs(900);
  });
});

describe('EndSavedGame records a left game (SAV-08)', () => {
  it('should_record_the_score_once_and_sync_when_the_next_game_starts_after_a_left_game', async () => {
    const api = merge().givenASignedInPlayer().givenAGameInProgress();
    await api.whenAMoveIsPlayed();
    api.givenTheShownScoreIsNoted();
    await api.whenTheAppRestarts();
    await api.whenTheGameStarts();

    await api.whenTheLeftGameIsEnded();

    api
      .thenItSucceeds()
      .thenTheStoredHighScoreMatchesTheNotedScore(SessionMother.adaId())
      .thenAdaHasNoSavedGame()
      .thenTheSentHighScoresAre();
    await api.whenThePendingSyncRuns();
    api.thenTheSentHighScoresIncludeTheNotedScore();
    await api.whenTheLeftGameIsEnded();
    api.thenItSucceeds().thenNoPendingSyncIsHandedBack();
  });

  it('should_save_the_score_of_the_left_game_when_a_new_game_starts', async () => {
    const api = merge().givenASignedInPlayer().givenAGameInProgress();
    await api.whenAMoveIsPlayed();
    api.givenTheShownScoreIsNoted();
    await api.whenTheAppRestarts();

    await api.whenANewGameStarts();

    api
      .thenItSucceeds()
      .thenTheScoreShownIs(0)
      .thenTheStoredHighScoreMatchesTheNotedScore(SessionMother.adaId())
      .thenAdaHasNoSavedGame()
      .thenAPendingSyncIsHandedBack();
    await api.whenThePendingSyncRuns();
    api.thenTheSentHighScoresIncludeTheNotedScore();
  });

  it('should_keep_the_record_and_start_the_new_game_when_the_left_score_cannot_be_saved', async () => {
    const api = merge().givenAGameInProgress();
    await api.whenAMoveIsPlayed();
    await api.whenTheAppRestarts();
    api.givenTheStoreRefusesTheWritesOf('progress:');

    await api.whenANewGameStarts();

    api
      .thenItSucceeds()
      .thenTheAnswerCarriesASaveFailure()
      .thenTheScoreShownIs(0)
      .thenTheStoredHighScoreIs(undefined);
    api.thenASavedGameIsKept();
  });

  it('should_keep_the_left_game_and_its_record_when_the_new_game_fails_to_start', async () => {
    const api = merge().givenAGameInProgress();
    await api.whenAMoveIsPlayed();
    api.givenTheShownScoreIsNoted();
    await api.whenTheAppRestarts();
    await api.whenTheGameStarts();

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
    const api = merge().givenAGameInProgress();
    await api.whenAMoveIsPlayed();
    api.givenTheShownScoreIsNoted();
    await api.whenTheGameStarts();

    await api.whenTheLeftGameIsEnded();

    api.thenTheStoredHighScoreMatchesTheNotedScore().thenTheSavedGameTextIs(undefined);
  });

  // Issue #619: one owner read picks the record and the progress that saves its score.
  it('should_save_the_left_score_in_the_progress_of_the_record_owner_when_a_later_owner_read_answers_the_anonymous_owner', async () => {
    const api = merge().givenASignedInPlayer().givenTheSavedGameTextOfAda(savedGameTextOf(900));
    await api.whenTheGameStarts();

    await api.givenTheSessionReadFailsAfterOneMoreRead().whenTheLeftGameIsEnded();

    api
      .thenItSucceeds()
      .thenTheStoredHighScoreIs(900, SessionMother.adaId())
      .thenTheStoredHighScoreIs(undefined)
      .thenAdaHasNoSavedGame();
  });

  it('should_keep_the_record_of_the_running_game_when_no_game_was_left', async () => {
    const api = merge().givenAGameInProgress();
    await api.whenAMoveIsPlayed();

    await api.whenTheLeftGameIsEnded();

    api
      .thenNoPendingSyncIsHandedBack()
      .thenTheStoredHighScoreIs(undefined)
      .givenTheShownScoreIsNoted()
      .thenTheSavedPendingScoreMatchesTheNotedScore();
  });

  it('should_keep_the_old_score_when_the_left_game_cannot_be_saved_and_the_new_game_plays_to_its_end', async () => {
    const api = merge()
      .givenTheSavedGameText(savedGameTextOf(900_000))
      .givenTheStoreRefusesTheWritesOf('progress:');
    await api.whenTheGameStarts();
    await api.whenTheLeftGameIsEnded();
    api.thenItFailsWith('save-failed');

    await api.whenTheGameIsPlayedToItsEnd();
    api.thenEveryMoveButTheLastCarriesASaveFailure(2);
    await api.whenTheGameEnds();

    api.thenTheStoredHighScoreIs(undefined).thenTheSavedPendingScoreIs(900_000);
  });

  it('should_record_the_left_score_and_hand_back_a_sync_when_a_later_move_can_save_it', async () => {
    const api = merge()
      .givenASignedInPlayer()
      .givenTheSavedGameTextOfAda(savedGameTextOf(900))
      .givenTheStoreRefusesTheWritesOf('progress:');
    await api.whenTheGameStarts();
    await api.whenTheLeftGameIsEnded();

    await api.givenTheStoreAcceptsTheWritesAgain().whenAMoveIsPlayed();

    api
      .thenNoSaveFailureIsAnswered()
      .thenTheStoredHighScoreIs(900, SessionMother.adaId())
      .givenTheShownScoreIsNoted()
      .thenTheSavedPendingScoreOfAdaMatchesTheNotedScore();
    await api.whenThePendingSyncRuns();
    api.thenTheSentHighScoresAre(900);
  });

  it('should_record_the_left_score_before_the_new_game_writes_when_that_save_is_slow', async () => {
    const api = merge().givenTheSavedGameText(savedGameTextOf(900));
    await api.whenTheGameStarts();

    await api.whenAMoveIsPlayedWhileTheLeftScoreIsSavedSlowly();

    api
      .givenTheShownScoreIsNoted()
      .thenTheStoredHighScoreIs(900)
      .thenTheSavedPendingScoreMatchesTheNotedScore();
  });

  // Later versions of the record keep `pendingScore` with this name and meaning.
  it('should_record_the_pending_score_when_the_other_parts_of_the_record_are_unknown', async () => {
    const api = merge().givenTheSavedGameText('{"version":9,"pendingScore":900,"actions":0}');
    await api.whenTheGameStarts();

    await api.whenTheLeftGameIsEnded();

    api.thenTheStoredHighScoreIs(900).thenTheSavedGameTextIs(undefined);
  });

  it('should_play_and_write_over_nothing_when_the_record_cannot_be_read', async () => {
    const api = merge()
      .givenTheSavedGameText(savedGameTextOf(900))
      .givenTheSavedGamesCannotBeRead();
    await api.whenTheGameStarts();
    await api.whenTheLeftGameIsEnded();
    api.thenItFailsWith('save-failed');

    await api.whenAMoveIsPlayed();

    api.thenItSucceeds().thenTheAnswerCarriesASaveFailure().thenTheSavedPendingScoreIs(900);
  });
});

describe('SyncProgress sends no pending score (SAV-07)', () => {
  it('should_send_no_pending_score_when_a_sign_in_or_another_finished_game_syncs', async () => {
    // The record of no account is on another figure than the game that plays, so only the sync
    // is under test. A record of the same figure moves to the user at the sign-in (SAV-17, #532).
    const api = merge()
      .givenAStoredHighScore(50)
      .givenTheSavedGameText(savedGameTextOf(900), FigureMother.square());
    await api.whenThePlayerSignsIn();
    // The three games with no local progress send an empty progress (SYN-03, #468).
    const signIn = [undefined, undefined, undefined, 50];
    api.thenTheSentHighScoresAre(...signIn);

    await api
      .givenTheSavedGameTextOfAda(savedGameTextOf(800), FigureMother.square())
      .whenTheGameStarts();
    await api.whenAMoveIsPlayed();
    await api.whenTheGameEnds();
    await api.whenTheResultSyncSettles();

    api.givenTheShownScoreIsNoted();
    api.thenTheSentHighScoresIncludeTheHigherOfStoredAndShownScore(...signIn);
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
