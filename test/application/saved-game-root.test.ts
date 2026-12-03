/** @jest-environment node */
import { TopologyId } from '../../src/domain/shared/topology-id';
import { GameIdMother } from '../support/mothers/game-id-mother';
import { ContinueSavedGameTestingApi } from '../support/testing-api/saved-game/continue-saved-game-testing-api';
import {
  continuableSavedGameTextOf,
  SavedGameTestingApi,
  savedGameTextOf,
} from '../support/testing-api/saved-game/saved-game-testing-api';

// Issues #529 and #530: the saved game as the composition root wires it, through its use cases and
// the presenter of a game session. A restart builds a new root over the same stores.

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
      const pending = api.scoreShown();

      await api.whenTheAppRestarts();
      await api.whenTheProgressIsLoaded();

      api.thenTheLoadedHighScoreIs(pending).thenTheSavedPendingScoreIs(pending);
    },
  );

  it('should_keep_a_saved_game_with_no_pending_score_when_a_level_is_played', async () => {
    const api = await new SavedGameTestingApi(GameIdMother.fit()).whenTheGameStarts();

    await api.whenTheFirstFitLevelIsPlayedOneMove();

    api.thenItSucceeds().thenASavedGameWithNoPendingScoreIsKept();
  });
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
