/** @jest-environment node */
import { FigureMother } from '../support/mothers/figure-mother';
import { GameIdMother } from '../support/mothers/game-id-mother';
import {
  ContinueSavedGameTestingApi,
  type ScreenInput,
} from '../support/testing-api/saved-game/continue-saved-game-testing-api';
import { SavedLevelTestingApi } from '../support/testing-api/saved-game/saved-level-testing-api';
import {
  continuableSavedGameTextOf,
  SavedGameTestingApi,
  savedGameTextOf,
} from '../support/testing-api/saved-game/saved-game-testing-api';

// Issues #529, #530 and #620: the saved game as the composition root wires it, through its use
// cases and the presenter of a game session. A restart builds a new root over the same stores.
// For a game with levels, the backend gives invented copies of the levels that the cases play,
// so no case plays a bundled file (#639).

afterEach(() => jest.restoreAllMocks());

const FIGURES = FigureMother.every();

describe('the saved game of the composition root', () => {
  it.each(
    [GameIdMother.lines(), GameIdMother.merge()].flatMap((gameId) =>
      FIGURES.map((figure) => [gameId, figure] as const),
    ),
  )(
    'should_show_the_pending_score_when_the_app_closes_during_a_game_with_no_levels',
    async (gameId, figure) => {
      const api = new SavedGameTestingApi(gameId, figure)
        .givenAGameInProgress()
        .givenTheScoreOfTheGameIsNoted()
        .givenTheAppHasRestarted();

      await api.whenTheProgressIsLoaded();

      api
        .thenTheLoadedHighScoreMatchesTheNotedScore()
        .thenTheSavedPendingScoreMatchesTheNotedScore();
    },
  );

  it('should_keep_a_saved_game_with_no_pending_score_when_a_level_is_played', async () => {
    const api = new SavedGameTestingApi(GameIdMother.fit()).givenAStartedGame();

    await api.whenTheFirstFitLevelIsPlayedOneMove();

    api.thenItSucceeds().thenASavedGameWithNoPendingScoreIsKept();
  });
});

// Issue #678: the score sign of the game screen shows the high score that the player sees, the
// higher of the stored one and the pending score of the game (SAV-06), as `LoadProgress` gives it.
describe('the best score of the game screen', () => {
  it('should_show_the_stored_high_score_as_the_best_when_a_slide_scores_less', async () => {
    const api = new SavedGameTestingApi()
      .givenAStoredHighScore(5000)
      .givenTheGameScreenIsOpen()
      .givenTheScreenSlidUntilItScored();

    await api.whenTheScreenSlides();

    api.thenTheScreenShowsTheBest(5000);
  });

  it('should_show_the_pending_score_as_the_best_when_no_high_score_is_stored', async () => {
    const api = new SavedGameTestingApi()
      .givenTheGameScreenIsOpen()
      .givenTheScreenSlidUntilItScored();

    await api.whenTheScreenSlides();

    api.thenTheScreenShowsItsScoreAsTheBest();
  });

  it('should_show_no_best_when_the_game_has_levels', async () => {
    const api = new SavedGameTestingApi(GameIdMother.fit());

    await api.whenTheGameScreenOpens();

    api.thenTheScreenShowsTheBest(undefined);
  });
});

// Issue #678 with the decision of #321: Hexa Fit and Hexa Sort count their moves and Hexa Lines
// and Hexa Merge count none, so the score sign shows the move count only when the answer of the
// use case carries one.
describe('the move count of the game screen', () => {
  it.each([GameIdMother.fit(), GameIdMother.sort()])(
    'should_show_the_moves_of_the_level_when_the_screen_of_a_game_with_levels_opens',
    async (gameId) => {
      const api = new SavedGameTestingApi(gameId);

      await api.whenTheGameScreenOpens();

      api.thenTheScreenShowsTheMoves(0);
    },
  );

  it.each([GameIdMother.lines(), GameIdMother.merge()])(
    'should_show_no_moves_when_the_screen_of_a_game_with_no_levels_opens',
    async (gameId) => {
      const api = new SavedGameTestingApi(gameId);

      await api.whenTheGameScreenOpens();

      api.thenTheScreenShowsTheMoves(undefined);
    },
  );
});

describe('the game presenter and a left game', () => {
  it('should_record_the_left_score_and_sync_when_the_game_screen_opens_again', async () => {
    const api = new SavedGameTestingApi()
      .givenASignedInPlayer()
      .givenTheSavedGameTextOfAda(savedGameTextOf(900));

    await api.whenTheGameScreenOpens();

    api.thenTheScreenShowsABoard().thenAdaHasNoSavedGame().thenTheSentHighScoresAre(900);
  });

  it('should_show_the_new_game_when_the_sync_of_the_left_game_does_not_answer', async () => {
    const api = new SavedGameTestingApi()
      .givenASignedInPlayer()
      .givenTheSavedGameTextOfAda(savedGameTextOf(900))
      .givenTheBackendDoesNotAnswerTheSync();

    await api.whenTheGameScreenOpens();

    api.thenTheScreenShowsABoard().thenAdaHasNoSavedGame();
    await api.dropTheHeldSync();
  });

  // Issue #619: the request to sign in goes away when the player signed in again.
  it('should_stop_asking_the_player_to_sign_in_when_the_player_signed_in_and_the_screen_shows_the_next_answer', async () => {
    const api = new ContinueSavedGameTestingApi()
      .givenASignedInPlayer()
      .givenTheSavedGameTextOfAda(continuableSavedGameTextOf(900))
      .givenTheStoreRefusesTheWritesOf('progress:')
      .givenTheBackendRefusesTheToken()
      .givenTheGameScreenIsOpen()
      .givenThePlayerChoosesANewGameOnTheScreen()
      .givenTheStoreAcceptsTheWritesAgain()
      .givenASlideMakesTheScreenAskToSignIn()
      .givenTheBackendAcceptsTheToken()
      .givenThePlayerSignsIn();

    await api.whenTheScreenSlides();

    api.thenTheScreenDoesNotAskToSignIn();
  });

  // Issue #619: a slide waits for the write of its record, and a rejected input answers at once.
  it('should_keep_the_error_of_a_later_input_when_an_earlier_slide_answers_after_it', async () => {
    const api = new SavedGameTestingApi()
      .givenTheGameScreenIsOpen()
      .givenTheWriteOfASlideOfTheScreenIsSlow();

    await api.whenTheScreenRedoesBeforeTheWriteEnds();

    api.thenTheScreenShowsTheError('play.error.nothing-to-redo');
  });

  it('should_send_nothing_when_the_screen_opens_and_the_left_score_cannot_be_saved', async () => {
    const api = new SavedGameTestingApi()
      .givenASignedInPlayer()
      .givenTheSavedGameTextOfAda(savedGameTextOf(900))
      .givenTheStoreRefusesTheWritesOf('progress:');

    await api.whenTheGameScreenOpens();

    api.thenTheSentHighScoresAre();
  });

  it('should_sync_when_a_later_move_of_the_screen_records_the_left_score', async () => {
    const api = new SavedGameTestingApi()
      .givenASignedInPlayer()
      .givenTheSavedGameTextOfAda(savedGameTextOf(900))
      .givenTheStoreRefusesTheWritesOf('progress:')
      .givenTheGameScreenIsOpen()
      .givenTheStoreAcceptsTheWritesAgain();

    await api.whenTheScreenSlides();

    api.thenTheSentHighScoresAre(900);
  });

  // The saved game of Ada, whose token the backend refuses.
  const adaWithARefusedToken = () =>
    new ContinueSavedGameTestingApi()
      .givenASignedInPlayer()
      .givenTheSavedGameTextOfAda(continuableSavedGameTextOf(900))
      .givenTheBackendRefusesTheToken();

  it('should_only_ask_to_continue_when_the_screen_opens_on_a_saved_game', async () => {
    const api = adaWithARefusedToken();

    await api.whenTheGameScreenOpens();

    api
      .thenTheScreenAsksToContinue(true)
      .thenTheSentHighScoresAre()
      .thenTheScreenDoesNotAskToSignIn();
  });

  it('should_ask_the_player_to_sign_in_when_the_player_chooses_a_new_game_and_the_backend_refuses_the_token', async () => {
    const api = adaWithARefusedToken().givenTheGameScreenIsOpen();

    await api.whenThePlayerChoosesANewGameOnTheScreen();

    api.thenTheScreenShowsABoard().thenTheSentHighScoresAre(900).thenTheScreenAsksToSignIn();
  });

  it('should_not_ask_the_player_to_sign_in_when_the_player_chooses_a_new_game_and_the_left_score_cannot_be_saved', async () => {
    const api = adaWithARefusedToken()
      .givenTheStoreRefusesTheWritesOf('progress:')
      .givenTheGameScreenIsOpen();

    await api.whenThePlayerChoosesANewGameOnTheScreen();

    api.thenTheSentHighScoresAre().thenTheScreenDoesNotAskToSignIn();
  });

  it('should_ask_the_player_to_sign_in_when_a_move_of_the_new_game_records_the_left_score_and_the_token_is_refused', async () => {
    const api = adaWithARefusedToken()
      .givenTheStoreRefusesTheWritesOf('progress:')
      .givenTheGameScreenIsOpen()
      .givenThePlayerChoosesANewGameOnTheScreen()
      .givenTheStoreAcceptsTheWritesAgain();

    await api.whenTheScreenSlides();

    api.thenTheSentHighScoresAre(900).thenTheScreenAsksToSignIn();
  });
});

// Each game with a board on the hexagon, and the level that its screen opens.
const SAVED_GAMES = [
  ['hexa-lines', () => new ContinueSavedGameTestingApi(GameIdMother.lines()), undefined],
  ['hexa-merge', () => new ContinueSavedGameTestingApi(GameIdMother.merge()), undefined],
  ['hexa-fit', () => new SavedLevelTestingApi(GameIdMother.fit()), 'fit-01'],
  ['hexa-sort', () => new SavedLevelTestingApi(GameIdMother.sort()), 'sort-01'],
] as const;

describe('a saved game that one read cannot get (SAV-15)', () => {
  it.each(SAVED_GAMES)(
    'should_keep_the_saved_game_when_the_read_fails_as_the_screen_opens',
    async (_game, build, levelId) => {
      const api = build().givenAStoppedGame(levelId).givenTheNextReadOfTheSavedGameFails();

      await api.whenTheGameScreenOpens(levelId);

      api
        .thenTheSavedGameTextMatchesTheNotedText()
        .thenTheScreenAsksAboutAnUnreadGame()
        .thenTheScreenShowsNoBoard()
        .thenTheLogKeepsTheFailureOf('FindSavedGame', 'read-failed');
    },
  );

  it.each(SAVED_GAMES)(
    'should_ask_the_usual_question_when_the_player_tries_again_after_a_failed_search',
    async (_game, build, levelId) => {
      const api = build()
        .givenAStoppedGame(levelId)
        .givenTheNextReadOfTheSavedGameFails()
        .givenTheScreenOpensOnAnUnreadGame(levelId);

      await api.whenThePlayerContinuesOnTheScreen();

      api.thenTheScreenAsksTheUsualQuestion().thenTheSavedGameTextMatchesTheNotedText();
    },
  );

  it.each(SAVED_GAMES)(
    'should_continue_the_saved_game_when_the_player_continues_after_a_second_search',
    async (_game, build, levelId) => {
      const api = build()
        .givenAStoppedGame(levelId)
        .givenTheNextReadOfTheSavedGameFails()
        .givenTheScreenOpensOnAnUnreadGame(levelId)
        .givenThePlayerTriesAgainOnTheScreen();

      await api.whenThePlayerContinuesOnTheScreen();

      api
        .thenTheScreenAsksToContinue(false)
        .thenTheScreenShowsABoard()
        .thenTheScreenShowsNoError()
        .thenTheSavedGameTextMatchesTheNotedText();
    },
  );

  it.each(SAVED_GAMES)(
    'should_keep_the_saved_game_when_the_read_fails_as_the_player_continues',
    async (_game, build, levelId) => {
      const api = build()
        .givenAStoppedGame(levelId)
        .givenTheGameScreenIsOpen(levelId)
        .givenTheNextReadOfTheSavedGameFails();

      await api.whenThePlayerContinuesOnTheScreen();

      api
        .thenTheSavedGameTextMatchesTheNotedText()
        .thenTheScreenAsksAboutAnUnreadGame()
        .thenTheScreenShowsNoBoard()
        .thenTheLogKeepsTheFailureOf('ContinueSavedGame', 'read-failed');
    },
  );

  it.each(SAVED_GAMES)(
    'should_continue_the_saved_game_when_the_player_tries_again_after_a_failed_continuation',
    async (_game, build, levelId) => {
      const api = build()
        .givenAStoppedGame(levelId)
        .givenTheGameScreenIsOpen(levelId)
        .givenTheNextReadOfTheSavedGameFails()
        .givenThePlayerContinuesAnUnreadGame();

      await api.whenThePlayerContinuesOnTheScreen();

      api
        .thenTheScreenAsksToContinue(false)
        .thenTheScreenShowsABoard()
        .thenTheScreenShowsNoError()
        .thenTheSavedGameTextMatchesTheNotedText();
    },
  );

  it('should_end_the_saved_game_when_the_player_chooses_a_new_game_after_a_failed_read', async () => {
    const api = new ContinueSavedGameTestingApi(GameIdMother.lines())
      .givenAStoppedGame()
      .givenTheNextReadOfTheSavedGameFails()
      .givenTheScreenOpensOnAnUnreadGame();

    await api.whenThePlayerChoosesANewGameOnTheScreen();

    api
      .thenTheScreenAsksToContinue(false)
      .thenTheScreenShowsABoard()
      .thenTheStoredHighScoreMatchesTheNotedSavedGameScore()
      .thenTheSavedGameTextIs(undefined);
  });
});

// A game with no levels and a game with levels, each with the level that its screen opens.
const GAMES_OF_ADA = [
  ['hexa-merge', () => new ContinueSavedGameTestingApi(), undefined],
  ['hexa-fit', () => new SavedLevelTestingApi(GameIdMother.fit()), 'fit-01'],
] as const;

describe('a session read that fails for a signed-in player (SAV-15)', () => {
  it.each(GAMES_OF_ADA)(
    'should_keep_the_saved_game_of_the_player_when_the_session_read_fails_as_the_screen_opens',
    async (_game, build, levelId) => {
      const api = build()
        .givenASignedInPlayer()
        .givenAStoppedGame(levelId)
        .givenTheNextReadOfTheSessionFails();

      await api.whenTheGameScreenOpens(levelId);

      api
        .thenTheSavedGameTextOfAdaMatchesTheNotedText()
        .thenTheScreenAsksAboutAnUnreadGame()
        .thenTheLogKeepsTheFailureOf('FindSavedGame', 'read-failed');
    },
  );

  it.each(GAMES_OF_ADA)(
    'should_ask_the_usual_question_when_the_player_tries_again_after_a_failed_session_read',
    async (_game, build, levelId) => {
      const api = build()
        .givenASignedInPlayer()
        .givenAStoppedGame(levelId)
        .givenTheNextReadOfTheSessionFails()
        .givenTheScreenOpensOnAnUnreadGame(levelId);

      await api.whenThePlayerContinuesOnTheScreen();

      api.thenTheScreenAsksTheUsualQuestion().thenTheSavedGameTextOfAdaMatchesTheNotedText();
    },
  );

  it.each(GAMES_OF_ADA)(
    'should_keep_the_saved_game_of_the_player_when_the_session_read_fails_as_the_player_continues',
    async (_game, build, levelId) => {
      const api = build()
        .givenASignedInPlayer()
        .givenAStoppedGame(levelId)
        .givenTheGameScreenIsOpen(levelId)
        .givenTheNextReadOfTheSessionFails();

      await api.whenThePlayerContinuesOnTheScreen();

      api
        .thenTheSavedGameTextOfAdaMatchesTheNotedText()
        .thenTheScreenAsksAboutAnUnreadGame()
        .thenTheLogKeepsTheFailureOf('ContinueSavedGame', 'read-failed');
    },
  );

  it.each(GAMES_OF_ADA)(
    'should_continue_the_saved_game_of_the_player_when_the_player_tries_again_after_a_failed_session_read',
    async (_game, build, levelId) => {
      const api = build()
        .givenASignedInPlayer()
        .givenAStoppedGame(levelId)
        .givenTheGameScreenIsOpen(levelId)
        .givenTheNextReadOfTheSessionFails()
        .givenThePlayerContinuesAnUnreadGame();

      await api.whenThePlayerContinuesOnTheScreen();

      api
        .thenTheScreenShowsABoard()
        .thenTheScreenShowsNoError()
        .thenTheSavedGameTextOfAdaMatchesTheNotedText();
    },
  );

  it('should_ask_the_usual_question_when_the_device_has_no_secure_storage', async () => {
    const api = new ContinueSavedGameTestingApi()
      .givenADeviceWithNoSecureStorage()
      .givenAStoppedGame();

    await api.whenTheGameScreenOpens();

    api.thenTheScreenAsksTheUsualQuestion();
  });

  it('should_continue_the_saved_game_when_the_device_has_no_secure_storage', async () => {
    const api = new ContinueSavedGameTestingApi()
      .givenADeviceWithNoSecureStorage()
      .givenAStoppedGame()
      .givenTheGameScreenIsOpen();

    await api.whenThePlayerContinuesOnTheScreen();

    api
      .thenTheScreenShowsABoard()
      .thenTheScreenShowsNoError()
      .thenTheSavedGameTextMatchesTheNotedText();
  });
});

// Kept session texts that the app cannot read: not JSON, a version that it does not read, and the
// wrong shape.
const UNREADABLE_SESSIONS = [
  ['not JSON', 'not json'],
  ['an unknown version', JSON.stringify({ version: 9, userId: 'ada' })],
  ['the wrong shape', '[]'],
] as const;

describe('a kept session that the app cannot read (SAV-15)', () => {
  it.each(UNREADABLE_SESSIONS)(
    'should_ask_the_usual_question_when_the_kept_session_cannot_be_parsed',
    async (_kind, text) => {
      const api = new ContinueSavedGameTestingApi()
        .givenTheKeptSessionText(text)
        .givenAStoppedGame();

      await api.whenTheGameScreenOpens();

      api.thenTheScreenAsksTheUsualQuestion();
    },
  );

  it.each(UNREADABLE_SESSIONS)(
    'should_continue_the_anonymous_saved_game_when_the_kept_session_cannot_be_parsed',
    async (_kind, text) => {
      const api = new ContinueSavedGameTestingApi()
        .givenTheKeptSessionText(text)
        .givenAStoppedGame()
        .givenTheGameScreenIsOpen();

      await api.whenThePlayerContinuesOnTheScreen();

      api
        .thenTheScreenShowsABoard()
        .thenTheScreenShowsNoError()
        .thenTheSavedGameTextMatchesTheNotedText();
    },
  );

  it.each(UNREADABLE_SESSIONS)(
    'should_show_a_board_with_no_question_when_the_kept_session_cannot_be_parsed',
    async (_kind, text) => {
      const api = new ContinueSavedGameTestingApi().givenTheKeptSessionText(text);

      await api.whenTheGameScreenOpens();

      api.thenTheScreenAsksToContinue(false).thenTheScreenShowsABoard().thenTheScreenShowsNoError();
    },
  );
});

// Hexa Fit on a running level that the next screen finds saved, with moves to undo and to redo.
const fitWithAHistory = () => new SavedLevelTestingApi().givenAFitLevelWithAHistory();

// The Fit intent that takes the first witness piece back.
const REMOVE = { kind: 'remove', piece: 'a' } as const;

const INPUTS: readonly ScreenInput[] = ['move', 'undo', 'redo'];

describe('an input before the screen shows a game of its own (SAV-16)', () => {
  it.each(INPUTS)(
    'should_play_nothing_when_an_input_arrives_while_the_saved_game_is_looked_for',
    async (input) => {
      const api = fitWithAHistory().givenTheScreenStillLooksForTheSavedGame('fit-01');

      await api.whenAnInputArrivesBeforeTheReadEnds(input, REMOVE);

      api
        .thenTheSavedGameTextMatchesTheNotedText()
        .thenTheScreenAsksToContinue(true)
        .thenTheScreenShowsNoError();
    },
  );

  it.each(INPUTS)(
    'should_play_nothing_when_an_input_arrives_while_the_saved_game_is_continued',
    async (input) => {
      const api = fitWithAHistory()
        .givenTheGameScreenIsOpen('fit-01')
        .givenTheScreenStillContinuesTheSavedGame();

      await api.whenAnInputArrivesBeforeTheReadEnds(input, REMOVE);

      api
        .thenTheSavedGameTextMatchesTheNotedText()
        .thenTheScreenShowsABoard()
        .thenTheScreenShowsNoError();
    },
  );

  it.each(INPUTS)(
    'should_play_the_input_when_the_screen_has_continued_the_saved_game',
    async (input) => {
      const api = fitWithAHistory()
        .givenTheGameScreenIsOpen('fit-01')
        .givenTheSavedGameIsContinuedOnTheScreen();

      await api.whenAnInputArrivesOnTheScreen(input, REMOVE);

      api.thenTheSavedGameTextIsNotTheNotedText().thenTheScreenShowsNoError();
    },
  );

  it('should_show_the_text_of_a_missing_level_when_start_game_answers_level_not_found', async () => {
    const api = new SavedLevelTestingApi();

    await api.whenTheGameScreenOpens('fit-99');

    api.thenTheScreenShowsTheMissingLevel();
  });

  it('should_play_nothing_when_a_move_arrives_on_a_screen_whose_start_is_refused', async () => {
    const api = fitWithAHistory().givenTheScreenOpensOnALockedLevel('fit-02');

    await api.whenAnInputArrivesOnTheScreen('move', REMOVE);

    api.thenTheSavedGameTextMatchesTheNotedText().thenTheScreenShowsTheLockedLevel();
  });
});
