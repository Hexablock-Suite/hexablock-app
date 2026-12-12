/** @jest-environment node */
import { TopologyId } from '../../src/domain/shared/topology-id';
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

const FIGURES = [TopologyId.hex, TopologyId.square, TopologyId.triangle];

describe('the saved game of the composition root', () => {
  it.each(
    [GameIdMother.lines(), GameIdMother.merge()].flatMap((gameId) =>
      FIGURES.map((figure) => [gameId, figure] as const),
    ),
  )(
    'should_show_the_pending_score_when_the_app_closes_during_a_game_with_no_levels',
    async (gameId, figure) => {
      const api = new SavedGameTestingApi(gameId, figure);
      await api.whenTheGameStarts();
      await api.whenAMoveIsPlayed();
      api.givenTheShownScoreIsNoted();

      await api.whenTheAppRestarts();
      await api.whenTheProgressIsLoaded();

      api
        .thenTheLoadedHighScoreMatchesTheNotedScore()
        .thenTheSavedPendingScoreMatchesTheNotedScore();
    },
  );

  it('should_keep_a_saved_game_with_no_pending_score_when_a_level_is_played', async () => {
    const api = await new SavedGameTestingApi(GameIdMother.fit()).whenTheGameStarts();

    await api.whenTheFirstFitLevelIsPlayedOneMove();

    api.thenItSucceeds().thenASavedGameWithNoPendingScoreIsKept();
  });
});

// Issue #678: the score sign of the game screen shows the high score that the player sees, the
// higher of the stored one and the pending score of the game (SAV-06), as `LoadProgress` gives it.
describe('the best score of the game screen', () => {
  it('should_show_the_stored_high_score_as_the_best_when_a_slide_scores_less', async () => {
    const api = new SavedGameTestingApi().givenAStoredHighScore(5000);
    await api.whenTheGameScreenOpens();

    await api.whenTheScreenSlidesUntilItScores();

    api.thenTheScreenShowsTheBest(5000);
  });

  it('should_show_the_pending_score_as_the_best_when_no_high_score_is_stored', async () => {
    const api = new SavedGameTestingApi();
    await api.whenTheGameScreenOpens();

    await api.whenTheScreenSlidesUntilItScores();

    api
      .givenTheScreenScoreIsNoted()
      .thenTheScreenShowsTheNotedScoreAsItsBest()
      .thenTheScreenScoreMatchesTheNotedScore();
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
    await api.whenTheNetworkDropsTheHeldSync();
  });

  // Issue #619: the request to sign in goes away when the player signed in again.
  it('should_stop_asking_the_player_to_sign_in_when_the_player_signed_in_and_the_screen_shows_the_next_answer', async () => {
    const api = new ContinueSavedGameTestingApi()
      .givenASignedInPlayer()
      .givenTheSavedGameTextOfAda(continuableSavedGameTextOf(900))
      .givenTheStoreRefusesTheWritesOf('progress:')
      .givenTheBackendRefusesTheToken();
    await api.whenTheGameScreenOpens();
    await api.whenThePlayerChoosesANewGameOnTheScreen();
    await api.givenTheStoreAcceptsTheWritesAgain().whenTheScreenSlides();
    api.thenTheScreenAsksToSignIn();

    await api.givenTheBackendAcceptsTheToken().whenThePlayerSignsIn();
    await api.whenTheScreenSlides();

    api.thenTheScreenDoesNotAskToSignIn();
  });

  // Issue #619: a slide waits for the write of its record, and a rejected input answers at once.
  it('should_keep_the_error_of_a_later_input_when_an_earlier_slide_answers_after_it', async () => {
    const api = new SavedGameTestingApi();
    await api.whenTheGameScreenOpens();

    await api.whenARedoFindsNothingWhileTheWriteOfASlideIsSlow();

    api.thenTheScreenShowsTheError('play.error.nothing-to-redo');
  });

  it('should_sync_when_a_later_move_of_the_screen_records_the_left_score', async () => {
    const api = new SavedGameTestingApi()
      .givenASignedInPlayer()
      .givenTheSavedGameTextOfAda(savedGameTextOf(900))
      .givenTheStoreRefusesTheWritesOf('progress:');
    await api.whenTheGameScreenOpens();
    api.thenTheSentHighScoresAre();

    await api.givenTheStoreAcceptsTheWritesAgain().whenTheScreenSlides();

    api.thenTheSentHighScoresAre(900);
  });

  it('should_ask_the_player_to_sign_in_when_the_player_chooses_a_new_game_and_the_backend_refuses_the_token', async () => {
    const api = new ContinueSavedGameTestingApi()
      .givenASignedInPlayer()
      .givenTheSavedGameTextOfAda(continuableSavedGameTextOf(900))
      .givenTheBackendRefusesTheToken();
    await api.whenTheGameScreenOpens();
    api
      .thenTheScreenAsksToContinue(true)
      .thenTheSentHighScoresAre()
      .thenTheScreenDoesNotAskToSignIn();

    await api.whenThePlayerChoosesANewGameOnTheScreen();

    api.thenTheScreenShowsABoard().thenTheSentHighScoresAre(900).thenTheScreenAsksToSignIn();
  });

  it('should_ask_the_player_to_sign_in_when_a_move_of_the_new_game_records_the_left_score_and_the_token_is_refused', async () => {
    const api = new ContinueSavedGameTestingApi()
      .givenASignedInPlayer()
      .givenTheSavedGameTextOfAda(continuableSavedGameTextOf(900))
      .givenTheStoreRefusesTheWritesOf('progress:')
      .givenTheBackendRefusesTheToken();
    await api.whenTheGameScreenOpens();
    api.thenTheScreenAsksToContinue(true);
    await api.whenThePlayerChoosesANewGameOnTheScreen();
    api.thenTheSentHighScoresAre().thenTheScreenDoesNotAskToSignIn();

    await api.givenTheStoreAcceptsTheWritesAgain().whenTheScreenSlides();

    api.thenTheSentHighScoresAre(900).thenTheScreenAsksToSignIn();
  });
});

// A saved game of each game with a board on the hexagon: how to put one in the store, and the
// level that its screen opens.
const SAVED_GAMES = [
  ['hexa-lines', () => noLevels(GameIdMother.lines()), undefined],
  ['hexa-merge', () => noLevels(GameIdMother.merge()), undefined],
  ['hexa-fit', () => level(new SavedLevelTestingApi(GameIdMother.fit()), 'fit-01'), 'fit-01'],
  ['hexa-sort', () => level(new SavedLevelTestingApi(GameIdMother.sort()), 'sort-01'), 'sort-01'],
] as const;

async function noLevels(gameId: ReturnType<typeof GameIdMother.merge>) {
  const api = new ContinueSavedGameTestingApi(gameId);
  await api.whenTheGameStarts();
  await api.whenAMoveIsPlayed();
  return api;
}

async function level(api: SavedLevelTestingApi, levelId: string) {
  await api.whenTheLevelStarts(levelId);
  await api.whenAMoveIsPlayed();
  return api;
}

// A restarted app with a saved game, and its record.
async function stopped(arrange: () => Promise<ContinueSavedGameTestingApi>) {
  const api = await arrange();
  api.givenTheSavedGameTextIsNoted();
  await api.whenTheAppRestarts();
  return api;
}

function open(api: ContinueSavedGameTestingApi, levelId: string | undefined) {
  return api instanceof SavedLevelTestingApi && levelId !== undefined
    ? api.whenTheScreenOfTheLevelOpens(levelId)
    : api.whenTheGameScreenOpens();
}

describe('a saved game that one read cannot get (SAV-15)', () => {
  it.each(SAVED_GAMES)(
    'should_keep_the_saved_game_when_the_read_fails_as_the_screen_opens',
    async (_game, arrange, levelId) => {
      const api = await stopped(arrange);
      await api.whenTheNextReadOfTheSavedGameFails();

      await open(api, levelId);

      api
        .thenTheSavedGameTextMatchesTheNotedText()
        .thenTheScreenAsksAboutAnUnreadGame()
        .thenTheScreenShowsNoBoard()
        .thenTheLogKeepsTheFailureOf('FindSavedGame', 'read-failed');
      await api.whenThePlayerContinuesOnTheScreen();
      api.thenTheScreenAsksTheUsualQuestion().thenTheSavedGameTextMatchesTheNotedText();
      await api.whenThePlayerContinuesOnTheScreen();
      api.thenTheScreenAsksToContinue(false).thenTheScreenShowsABoard().thenTheScreenShowsNoError();
      api.thenTheSavedGameTextMatchesTheNotedText();
    },
  );

  it.each(SAVED_GAMES)(
    'should_keep_the_saved_game_when_the_read_fails_as_the_player_continues',
    async (_game, arrange, levelId) => {
      const api = await stopped(arrange);
      await open(api, levelId);
      await api.whenTheNextReadOfTheSavedGameFails();

      await api.whenThePlayerContinuesOnTheScreen();

      api
        .thenTheSavedGameTextMatchesTheNotedText()
        .thenTheScreenAsksAboutAnUnreadGame()
        .thenTheScreenShowsNoBoard()
        .thenTheLogKeepsTheFailureOf('ContinueSavedGame', 'read-failed');
      await api.whenThePlayerContinuesOnTheScreen();
      api.thenTheScreenAsksToContinue(false).thenTheScreenShowsABoard().thenTheScreenShowsNoError();
      api.thenTheSavedGameTextMatchesTheNotedText();
    },
  );

  it('should_end_the_saved_game_when_the_player_chooses_a_new_game_after_a_failed_read', async () => {
    const api = await stopped(() => noLevels(GameIdMother.lines()));
    await api.whenTheNextReadOfTheSavedGameFails();
    await api.whenTheGameScreenOpens();
    api.thenTheScreenAsksAboutAnUnreadGame().thenTheSavedGameTextMatchesTheNotedText();

    await api.whenThePlayerChoosesANewGameOnTheScreen();

    api
      .thenTheScreenAsksToContinue(false)
      .thenTheScreenShowsABoard()
      .thenTheStoredHighScoreMatchesTheNotedSavedGameScore()
      .thenTheSavedGameTextIs(undefined);
  });
});

// A saved game of a signed-in player: a game with no levels and a game with levels.
const SAVED_GAMES_OF_ADA = [
  ['hexa-merge', () => new ContinueSavedGameTestingApi(), undefined],
  ['hexa-fit', () => new SavedLevelTestingApi(GameIdMother.fit()), 'fit-01'],
] as const;

// A restarted app with a saved game of Ada, and its record.
async function stoppedAsAda(build: () => ContinueSavedGameTestingApi, levelId?: string) {
  const api = build().givenASignedInPlayer();
  if (api instanceof SavedLevelTestingApi && levelId !== undefined) {
    await api.whenTheLevelStarts(levelId);
  } else await api.whenTheGameStarts();
  await api.whenAMoveIsPlayed();
  api.givenTheSavedGameTextOfAdaIsNoted().thenTheNotedAdaSavedGameTextExists();
  await api.whenTheAppRestarts();
  return api;
}

describe('a session read that fails for a signed-in player (SAV-15)', () => {
  it.each(SAVED_GAMES_OF_ADA)(
    'should_keep_the_saved_game_of_the_player_when_the_session_read_fails_as_the_screen_opens',
    async (_game, build, levelId) => {
      const api = await stoppedAsAda(build, levelId);
      await api.whenTheNextReadOfTheSessionFails();

      await open(api, levelId);

      api
        .thenTheSavedGameTextOfAdaMatchesTheNotedText()
        .thenTheScreenAsksAboutAnUnreadGame()
        .thenTheLogKeepsTheFailureOf('FindSavedGame', 'read-failed');
      await api.whenThePlayerContinuesOnTheScreen();
      api.thenTheScreenAsksTheUsualQuestion().thenTheSavedGameTextOfAdaMatchesTheNotedText();
    },
  );

  it.each(SAVED_GAMES_OF_ADA)(
    'should_keep_the_saved_game_of_the_player_when_the_session_read_fails_as_the_player_continues',
    async (_game, build, levelId) => {
      const api = await stoppedAsAda(build, levelId);
      await open(api, levelId);
      await api.whenTheNextReadOfTheSessionFails();

      await api.whenThePlayerContinuesOnTheScreen();

      api
        .thenTheSavedGameTextOfAdaMatchesTheNotedText()
        .thenTheScreenAsksAboutAnUnreadGame()
        .thenTheLogKeepsTheFailureOf('ContinueSavedGame', 'read-failed');
      await api.whenThePlayerContinuesOnTheScreen();
      api
        .thenTheScreenShowsABoard()
        .thenTheScreenShowsNoError()
        .thenTheSavedGameTextOfAdaMatchesTheNotedText();
    },
  );

  it('should_ask_the_usual_question_when_the_device_has_no_secure_storage', async () => {
    const api = new ContinueSavedGameTestingApi().givenADeviceWithNoSecureStorage();
    await api.whenTheGameStarts();
    await api.whenAMoveIsPlayed();
    await api.whenTheAppRestarts();

    await api.whenTheGameScreenOpens();

    api.thenTheScreenAsksTheUsualQuestion();
    await api.whenThePlayerContinuesOnTheScreen();
    api.thenTheScreenShowsABoard().thenTheScreenShowsNoError();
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
    'should_continue_the_anonymous_saved_game_when_the_kept_session_cannot_be_parsed',
    async (_kind, text) => {
      const api = new ContinueSavedGameTestingApi().givenTheKeptSessionText(text);
      await api.whenTheGameStarts();
      await api.whenAMoveIsPlayed();
      await api.whenTheAppRestarts();

      await api.whenTheGameScreenOpens();

      api.thenTheScreenAsksTheUsualQuestion();
      await api.whenThePlayerContinuesOnTheScreen();
      api.thenTheScreenShowsABoard().thenTheScreenShowsNoError();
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

// Hexa Fit on a running level that the next screen finds saved: the record holds two placed
// pieces and one of them undone, so the running game can move, undo and redo.
async function fitWithAHistory() {
  const api = new SavedLevelTestingApi();
  await api.whenTheLevelStarts('fit-01');
  await api.whenTheWitnessMoveIsPlayed(0);
  await api.whenTheWitnessMoveIsPlayed(1);
  await api.whenTheMoveIsUndone();
  api.thenItSucceeds();
  api.givenTheSavedGameTextIsNoted();
  return api;
}

// The Fit intent that takes the first witness piece back.
const REMOVE = { kind: 'remove', piece: 'a' } as const;

const INPUTS: readonly ScreenInput[] = ['move', 'undo', 'redo'];

describe('an input before the screen shows a game of its own (SAV-16)', () => {
  it.each(INPUTS)(
    'should_play_nothing_when_an_input_arrives_while_the_saved_game_is_looked_for',
    async (input) => {
      const api = await fitWithAHistory();

      await api.whenAnInputArrivesWhileTheScreenLooksForTheSavedGame(input, REMOVE, 'fit-01');

      api
        .thenTheSavedGameTextMatchesTheNotedText()
        .thenTheScreenAsksToContinue(true)
        .thenTheScreenShowsNoError();
    },
  );

  it.each(INPUTS)(
    'should_play_nothing_when_an_input_arrives_while_the_saved_game_is_continued',
    async (input) => {
      const api = await fitWithAHistory();
      await api.whenTheScreenOfTheLevelOpens('fit-01');

      await api.whenAnInputArrivesWhileTheScreenContinuesTheSavedGame(input, REMOVE);

      api
        .thenTheSavedGameTextMatchesTheNotedText()
        .thenTheScreenShowsABoard()
        .thenTheScreenShowsNoError();
    },
  );

  it.each(INPUTS)(
    'should_play_the_input_when_the_screen_has_continued_the_saved_game',
    async (input) => {
      const api = await fitWithAHistory();
      await api.whenTheScreenOfTheLevelOpens('fit-01');
      await api.whenThePlayerContinuesOnTheScreen();

      await api.whenAnInputArrivesOnTheScreen(input, REMOVE);

      api.thenTheSavedGameTextIsNotTheNotedText().thenTheScreenShowsNoError();
    },
  );

  it('should_show_the_text_of_a_missing_level_when_start_game_answers_level_not_found', async () => {
    const api = await fitWithAHistory();

    await api.whenTheScreenOfTheLevelOpens('fit-99');

    api.thenTheScreenShowsTheMissingLevel();
  });

  it('should_play_nothing_when_a_move_arrives_on_a_screen_whose_start_is_refused', async () => {
    const api = await fitWithAHistory();
    await api.whenTheScreenOfTheLevelOpens('fit-02');

    await api.whenAnInputArrivesOnTheScreen('move', REMOVE);

    api.thenTheSavedGameTextMatchesTheNotedText().thenTheScreenShowsTheLockedLevel();
  });
});
