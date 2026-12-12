/** @jest-environment node */
import fitFixture from '../fixtures/saved-games/hexa-fit.json';
import linesFixture from '../fixtures/saved-games/hexa-lines.json';
import mergeFixture from '../fixtures/saved-games/hexa-merge.json';
import sortFixture from '../fixtures/saved-games/hexa-sort.json';
import { FigureMother, type Figure } from '../support/mothers/figure-mother';
import { GameIdMother } from '../support/mothers/game-id-mother';
import { SavedRecordMother, type RecordChange } from '../support/mothers/saved-record-mother';
import { SessionMother } from '../support/mothers/session-mother';
import {
  ContinueSavedGameTestingApi,
  type SavedGameFixture,
} from '../support/testing-api/saved-game/continue-saved-game-testing-api';

// Issue #530 (SAV-09 to SAV-11): a saved game of Lines or Merge keeps how the game was played,
// and `ContinueSavedGame` builds the game again from it. The tests run the use cases of a real
// composition root over the real repositories. A restart builds a new root over the same stores.

afterEach(() => jest.restoreAllMocks());

const merge = () => new ContinueSavedGameTestingApi();
const lines = (figure: Figure = FigureMother.hex()) =>
  new ContinueSavedGameTestingApi(GameIdMother.lines(), figure);

const LINES_AND_MERGE = [GameIdMother.lines(), GameIdMother.merge()].flatMap((gameId) =>
  FigureMother.every().map((figure) => [gameId, figure] as const),
);

describe('ContinueSavedGame continues a saved game (SAV-09)', () => {
  it.each(LINES_AND_MERGE)(
    'should_find_the_saved_game_when_a_lines_or_merge_game_was_left_before_a_restart',
    async (gameId, figure) => {
      const api = new ContinueSavedGameTestingApi(gameId, figure).givenAGameLeftInPlay();

      await api.whenTheSavedGameIsLookedFor();

      api.thenASavedGameIsFound(true);
    },
  );

  it.each(LINES_AND_MERGE)(
    'should_answer_the_same_state_when_a_lines_or_merge_game_is_continued_after_a_restart',
    async (gameId, figure) => {
      const api = new ContinueSavedGameTestingApi(gameId, figure).givenAGameLeftInPlay();

      await api.whenTheSavedGameIsContinued();

      api.thenItSucceeds().thenTheGameIsAsNoted();
    },
  );

  it.each(LINES_AND_MERGE)(
    'should_offer_no_continue_past_the_target_when_a_lines_or_merge_game_is_continued',
    async (gameId, figure) => {
      const api = new ContinueSavedGameTestingApi(gameId, figure).givenAGameLeftInPlay();

      await api.whenTheSavedGameIsContinued();

      api.thenNoContinueOfferIsAnswered();
    },
  );

  // The game played three moves ahead, so the number of a move goes from 1 to 3.
  it.each(LINES_AND_MERGE.flatMap((game) => [1, 2, 3].map((number) => [...game, number] as const)))(
    'should_answer_the_same_next_pieces_when_a_continued_lines_or_merge_game_plays_on',
    async (gameId, figure, number) => {
      const api = new ContinueSavedGameTestingApi(gameId, figure)
        .givenAGameLeftInPlay()
        .givenTheSavedGameIsContinued()
        .givenTheMovesAheadArePlayedAgain(number - 1);

      await api.whenTheNextMoveAheadIsPlayedAgain();

      api.thenItSucceeds().thenTheMoveAnswersAsItDidWithNoRestart();
    },
  );

  it('should_offer_an_undo_when_a_merge_game_is_continued', async () => {
    const api = merge().givenAGameWithPlayedMoves(2).givenTheAppHasRestarted();

    await api.whenTheSavedGameIsContinued();

    api.thenTheMoveCanBeUndone(true);
  });

  it('should_undo_once_when_a_continued_merge_game_takes_a_move_back', async () => {
    const api = merge()
      .givenAGameWithPlayedMoves(2)
      .givenTheAppHasRestarted()
      .givenTheSavedGameIsContinued();

    await api.whenTheMoveIsUndone();

    api.thenItSucceeds().thenTheMoveCanBeUndone(false);
  });

  it('should_refuse_a_second_undo_when_a_continued_merge_game_took_a_move_back', async () => {
    const api = merge()
      .givenAGameWithPlayedMoves(2)
      .givenTheAppHasRestarted()
      .givenTheSavedGameIsContinued()
      .givenTheMoveIsUndone();

    await api.whenTheMoveIsUndone();

    api.thenItFailsWith('nothing-to-undo');
  });

  it('should_keep_the_pending_score_out_of_the_progress_when_a_continued_game_plays_a_move', async () => {
    const api = merge().givenASavedGame().givenTheAppHasRestarted().givenTheSavedGameIsContinued();

    await api.whenAMoveIsPlayed();

    api
      .thenNoSaveFailureIsAnswered()
      .thenTheStoredHighScoreIs(undefined)
      .thenTheSavedPendingScoreIsTheShownScore();
  });

  it('should_find_no_saved_game_when_no_action_was_accepted', async () => {
    const api = lines().givenAGameWithNoAcceptedMove();

    await api.whenTheSavedGameIsLookedFor();

    api.thenASavedGameIsFound(false);
  });
});

describe('ContinueSavedGame counts nothing for the achievements (SAV-10)', () => {
  // The next move of this game clears no line, so it writes no counter either. An event of the
  // replay that reaches this move would write one.
  it('should_keep_the_achievement_counters_when_a_continued_lines_game_with_cleared_lines_plays_a_move', async () => {
    const api = lines()
      .givenAGameWithPlayedMoves(1)
      .givenAMoveCountedForAnAchievement()
      .givenTheAppHasRestarted()
      .givenTheSavedGameIsContinued();

    await api.whenAMoveIsPlayed();

    await api.thenItSucceeds().thenNoAchievementCounterIsWrittenAgain();
  });
});

// The stored high score of each case is 1, below the score of the game in progress.
const STORED = 1;

// Each kind of record that cannot be continued, and whether it still holds its pending score.
const BAD_RECORDS = SavedRecordMother.brokenMergeGames();

// A Merge game whose record `alter` changed, so the app cannot continue it.
const broken = (alter: RecordChange) =>
  merge()
    .givenAStoredHighScore(STORED)
    .givenASavedGame()
    .givenTheAppHasRestarted()
    .givenTheRecordIsAltered(alter);

describe('a saved game that cannot be continued (SAV-11)', () => {
  it.each(BAD_RECORDS)(
    'should_fail_with_load_failed_when_the_saved_record_cannot_be_continued',
    async (_kind, alter) => {
      const api = broken(alter);

      await api.whenTheSavedGameIsContinued();

      api.thenItFailsWith('load-failed').thenTheLogKeepsTheFailureOf('ContinueSavedGame');
    },
  );

  it.each(BAD_RECORDS)(
    'should_keep_the_progress_when_a_new_game_ends_a_saved_record_that_cannot_be_continued',
    async (_kind, alter, keepsTheScore) => {
      const api = broken(alter).givenTheContinueHasFailed().givenAStartedGame();

      await api.whenTheLeftGameIsEnded();

      api.thenItSucceeds().thenTheStoredHighScoreIsTheNotedScoreIf(keepsTheScore, STORED);
    },
  );

  it.each(BAD_RECORDS)(
    'should_start_a_new_game_when_the_saved_game_cannot_be_continued',
    async (_kind, alter) => {
      const api = broken(alter);

      await api.whenTheSavedGameIsContinuedOrANewGameStarts();

      api.thenItSucceeds().thenTheScoreShownIs(0);
    },
  );

  it.each(BAD_RECORDS)(
    'should_log_the_failed_continue_when_a_new_game_starts_in_its_place',
    async (_kind, alter) => {
      const api = broken(alter);

      await api.whenTheSavedGameIsContinuedOrANewGameStarts();

      api.thenTheLogKeepsTheFailureOf('ContinueSavedGame');
    },
  );

  it.each(BAD_RECORDS)(
    'should_keep_the_high_score_when_a_new_game_starts_in_place_of_a_saved_game_that_cannot_be_continued',
    async (_kind, alter, keepsTheScore) => {
      const api = broken(alter);

      await api.whenTheSavedGameIsContinuedOrANewGameStarts();

      api.thenTheStoredHighScoreIsTheNotedScoreIf(keepsTheScore, STORED);
    },
  );

  it.each(BAD_RECORDS)(
    'should_show_a_new_board_with_no_error_when_the_saved_record_cannot_be_continued',
    async (_kind, alter) => {
      const api = merge()
        .givenAGameInProgress()
        .givenTheRecordIsAltered(alter)
        .givenTheAppHasRestarted()
        .givenTheGameScreenIsOpen();

      await api.whenThePlayerContinuesOnTheScreen();

      api.thenTheScreenAsksToContinue(false).thenTheScreenShowsABoard().thenTheScreenShowsNoError();
    },
  );
});

describe('a saved game that cannot be read (SAV-15)', () => {
  it('should_fail_with_read_failed_when_the_store_refuses_the_search_for_a_saved_game', async () => {
    const api = merge().givenAGameInProgress().givenTheNextReadOfTheSavedGameFails();

    await api.whenTheSavedGameIsLookedFor();

    api.thenItFailsWith('read-failed').thenTheLogKeepsTheFailureOf('FindSavedGame', 'read-failed');
  });

  it('should_fail_with_read_failed_when_the_store_refuses_the_read_of_the_game_to_continue', async () => {
    const api = merge().givenAGameInProgress().givenTheNextReadOfTheSavedGameFails();

    await api.whenTheSavedGameIsContinued();

    api
      .thenItFailsWith('read-failed')
      .thenTheLogKeepsTheFailureOf('ContinueSavedGame', 'read-failed');
  });

  it('should_fail_with_read_failed_when_find_saved_game_cannot_read_the_owner', async () => {
    const api = merge().givenAGameInProgress().givenTheNextReadOfTheSessionFails();

    await api.whenTheSavedGameIsLookedFor();

    api.thenItFailsWith('read-failed');
  });

  it('should_fail_with_read_failed_when_continue_saved_game_cannot_read_the_owner', async () => {
    const api = merge().givenAGameInProgress().givenTheNextReadOfTheSessionFails();

    await api.whenTheSavedGameIsContinued();

    api.thenItFailsWith('read-failed');
  });
});

describe('OpenGame and ContinueOrStartGame over a saved game that cannot be read (SAV-15)', () => {
  it('should_start_no_game_and_keep_the_record_when_the_search_for_the_saved_game_fails', async () => {
    const api = merge().givenASavedGame().givenTheNextReadOfTheSavedGameFails();

    await api.whenTheGameIsOpened();

    api
      .thenItFailsWith('read-failed')
      .thenTheLogKeepsTheFailureOf('FindSavedGame', 'read-failed')
      .thenTheSavedGameTextMatchesTheNotedText();
  });

  it('should_start_no_game_and_keep_the_record_when_the_read_of_the_game_to_continue_fails', async () => {
    const api = merge().givenASavedGame().givenTheNextReadOfTheSavedGameFails();

    await api.whenTheSavedGameIsContinuedOrANewGameStarts();

    api
      .thenItFailsWith('read-failed')
      .thenTheLogKeepsTheFailureOf('ContinueSavedGame', 'read-failed')
      .thenTheSavedGameTextMatchesTheNotedText();
  });
});

describe('OpenGame opens a game (SAV-09, SAV-11)', () => {
  it('should_start_a_new_game_when_no_saved_game_waits', async () => {
    const api = merge();

    await api.whenTheGameIsOpened();

    api.thenItSucceeds().thenTheOpeningWaitsForTheAnswerOfThePlayer(false).thenTheScoreShownIs(0);
  });

  it('should_start_nothing_and_change_nothing_when_a_saved_game_waits', async () => {
    const api = merge().givenASavedGame().givenTheAppHasRestarted();

    await api.whenTheGameIsOpened();

    api
      .thenItSucceeds()
      .thenTheOpeningWaitsForTheAnswerOfThePlayer(true)
      .thenTheSavedGameTextMatchesTheNotedText();
  });

  it('should_start_a_new_game_when_the_saved_game_that_is_found_cannot_be_continued', async () => {
    const api = broken(SavedRecordMother.withAnUnknownVersion);

    await api.whenTheGameIsOpened();

    api.thenItSucceeds().thenTheOpeningWaitsForTheAnswerOfThePlayer(false).thenTheScoreShownIs(0);
  });

  it('should_log_the_failed_search_when_the_saved_game_that_is_found_cannot_be_continued', async () => {
    const api = broken(SavedRecordMother.withAnUnknownVersion);

    await api.whenTheGameIsOpened();

    api.thenTheLogKeepsTheFailureOf('FindSavedGame');
  });

  it('should_save_the_old_score_when_the_saved_game_that_is_found_cannot_be_continued', async () => {
    const api = broken(SavedRecordMother.withAnUnknownVersion);

    await api.whenTheGameIsOpened();

    api.thenTheStoredHighScoreMatchesTheNotedScore();
  });
});

describe('the question of the game screen', () => {
  it('should_play_nothing_when_a_move_arrives_while_the_question_is_open', async () => {
    const api = merge().givenASavedGame().givenTheGameScreenIsOpen();

    await api.whenAMoveArrivesOnTheScreen();

    api
      .thenTheScreenAsksToContinue(true)
      .thenTheSavedGameTextMatchesTheNotedText()
      .thenTheScreenShowsNoError();
  });

  it('should_ask_again_and_change_nothing_when_the_screen_opens_again_before_the_answer', async () => {
    const api = merge().givenASavedGame().givenTheAppHasRestarted().givenTheGameScreenIsOpen();

    await api.whenTheGameScreenOpens();

    api
      .thenTheScreenAsksToContinue(true)
      .thenTheStoredHighScoreIs(undefined)
      .thenTheSavedGameTextMatchesTheNotedText();
  });
});

describe('EndSavedGame and a new game over a saved one', () => {
  const leftByAda = () =>
    merge().givenASignedInPlayer().givenASavedGame().givenTheAppHasRestarted();

  it('should_find_the_saved_game_of_the_player_when_the_app_restarts', async () => {
    const api = leftByAda();

    await api.whenTheSavedGameIsLookedFor();

    api.thenASavedGameIsFound(true);
  });

  it('should_save_the_old_score_when_the_game_left_for_a_new_one_ends', async () => {
    const api = leftByAda().givenAStartedGame();

    await api.whenTheLeftGameIsEnded();

    api.thenTheStoredHighScoreMatchesTheNotedScore(SessionMother.adaId());
  });

  it('should_remove_the_saved_game_when_the_game_left_for_a_new_one_ends', async () => {
    const api = leftByAda().givenAStartedGame();

    await api.whenTheLeftGameIsEnded();

    api.thenAdaHasNoSavedGame();
  });

  it('should_send_the_old_score_once_when_the_game_left_for_a_new_one_ends_twice', async () => {
    const api = leftByAda().givenAStartedGame().givenTheLeftGameIsEndedAndSynced();

    await api.whenTheLeftGameIsEnded();

    api.thenNoPendingSyncIsHandedBack().thenTheSentHighScoresIncludeTheNotedScore();
  });

  it('should_find_no_saved_game_when_the_game_left_for_a_new_one_has_ended', async () => {
    const api = leftByAda().givenAStartedGame().givenTheLeftGameIsEndedAndSynced();

    await api.whenTheSavedGameIsLookedFor();

    api.thenASavedGameIsFound(false);
  });
});

// One saved record of each variant that can be continued. A change of a rule or of a draw makes
// an old record replay to another board: then raise the version of the move codec of that variant
// and write its fixture again. The other fixtures stay as they are (#705).
describe('the fixture record of each variant', () => {
  it.each([
    [GameIdMother.lines(), linesFixture as SavedGameFixture],
    [GameIdMother.fit(), fitFixture as SavedGameFixture],
    [GameIdMother.sort(), sortFixture as SavedGameFixture],
    [GameIdMother.merge(), mergeFixture as SavedGameFixture],
  ])(
    'should_replay_to_the_known_board_when_the_fixture_record_of_a_variant_is_continued',
    async (gameId, fixture) => {
      const api = new ContinueSavedGameTestingApi(gameId).givenTheSavedGameText(
        JSON.stringify(fixture.record),
      );

      await api.whenTheSavedGameIsContinued();

      api.thenItSucceeds().thenTheBoardIs(fixture.board);
    },
  );
});
