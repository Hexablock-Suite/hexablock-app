/** @jest-environment node */
import { FigureMother } from '../support/mothers/figure-mother';
import { GameIdMother } from '../support/mothers/game-id-mother';
import { SessionMother } from '../support/mothers/session-mother';
import { continuableSavedGameTextOf } from '../support/testing-api/saved-game/saved-game-testing-api';
import { savedGameTextOf } from '../support/testing-api/saved-game/saved-game-testing-api';
import { AnonymousSavedGameTestingApi } from '../support/testing-api/saved-game/anonymous-saved-game-testing-api';

// Issue #532 (SAV-17, MRG-05): the saved game that a player played with no account follows the
// progress to the account that signs in. The cases enter through `Login` or `Register`, which
// the account presenter of a real composition root calls, and then through the game use cases.
// Only the stores, the fetch of the backend, the clock and the logger are doubles.

afterEach(() => jest.restoreAllMocks());

const FIGURES = FigureMother.every();
const GAMES = [GameIdMother.lines(), GameIdMother.merge(), GameIdMother.fit(), GameIdMother.sort()];

describe('the saved game that a sign-in moves to the account (SAV-17)', () => {
  // Ordered exception: sign-in, restart, screen opening and continuation share the migrated game.
  // https://github.com/Hexablock-Suite/hexablock-app/issues/637#issuecomment-7644706417
  it('should_continue_the_game_and_show_its_high_score_when_a_player_signs_in_after_a_merge_game_with_no_account', async () => {
    const api = new AnonymousSavedGameTestingApi().givenAGameInProgress();
    await api.whenThePlayerSignsIn();
    api.givenTheShownScoreIsNoted();

    await api.whenTheAppRestarts();
    await api.whenTheGameScreenOpens();
    api.thenTheScreenAsksToContinue(true);
    await api.whenThePlayerContinuesOnTheScreen();

    api
      .thenTheScreenShowsABoard()
      .thenTheScreenShowsTheNotedScoreAsItsBest()
      .thenTheScreenScoreMatchesTheNotedScore();
  });

  it.each(GAMES.flatMap((gameId) => FIGURES.map((figure) => [gameId, figure] as const)))(
    'should_move_the_saved_game_of_each_game_and_figure_when_a_player_signs_in',
    async (gameId, figure) => {
      const text = savedGameTextOf(900);
      const api = new AnonymousSavedGameTestingApi(gameId, figure).givenTheSavedGameText(text);

      await api.whenThePlayerSignsIn();

      api.thenTheSavedGameTextIs(undefined).thenTheSavedGameTextOfAdaIsAt(figure, text);
    },
  );

  it('should_send_no_pending_score_when_the_sign_in_syncs', async () => {
    const api = new AnonymousSavedGameTestingApi().givenAGameInProgress();

    await api.whenThePlayerSignsIn();

    api
      .givenTheShownScoreIsNoted()
      .thenTheSavedPendingScoreOfAdaMatchesTheNotedScore()
      .thenNoSyncRequestCarriesAScore()
      .thenTheStoredHighScoreIs(undefined, SessionMother.adaId());
  });

  // Ordered exception: play continues on the game migrated by this sign-in (#637, comment 7644706417).
  it('should_keep_the_pending_score_out_of_the_progress_when_the_running_game_goes_on_after_the_sign_in', async () => {
    const api = new AnonymousSavedGameTestingApi().givenAGameInProgress();
    await api.whenThePlayerSignsIn();

    await api.whenAMoveIsPlayed();

    api
      .thenTheStoredHighScoreIs(undefined, SessionMother.adaId())
      .givenTheShownScoreIsNoted()
      .thenTheSavedPendingScoreOfAdaMatchesTheNotedScore();
  });

  // Ordered exception: start and play follow migration on the same device (#637, comment 7644706417).
  it('should_record_the_score_of_the_moved_game_once_when_the_player_starts_a_new_game_after_the_sign_in', async () => {
    const api = new AnonymousSavedGameTestingApi().givenTheSavedGameText(savedGameTextOf(900));
    await api.whenThePlayerSignsIn();

    await api.whenTheGameStarts();
    await api.whenAMoveIsPlayed();

    api
      .thenTheStoredHighScoreIs(900, SessionMother.adaId())
      .thenTheStoredHighScoreIs(undefined)
      .thenTheSavedGameTextIs(undefined);
  });

  // Ordered exception: the second sign-in precedes opening this device's screen (#637, comment 7644706417).
  it('should_hide_the_saved_game_when_a_second_user_signs_in', async () => {
    const text = continuableSavedGameTextOf(900);
    const api = new AnonymousSavedGameTestingApi()
      .givenAKeptSessionOf(SessionMother.grace())
      .givenTheSavedGameText(text);

    await api.whenThePlayerSignsIn();
    await api.whenTheGameScreenOpens();

    api
      .thenTheScreenAsksToContinue(false)
      .thenAdaHasNoSavedGame()
      .thenTheSavedGameTextOfGraceIs(text)
      .thenTheSavedGameTextIs(undefined);
  });

  it('should_sign_in_and_merge_the_progress_when_the_store_refuses_the_move', async () => {
    const text = continuableSavedGameTextOf(900);
    const api = new AnonymousSavedGameTestingApi()
      .givenAStoredHighScore(5000)
      .givenTheSavedGameText(text)
      .givenTheStoreRefusesTheWritesOf('saved-game:');

    await api.whenThePlayerSignsIn();

    await api.thenTheKeptSessionIsOfAda();
    api
      .thenTheStoredHighScoreIs(5000, SessionMother.adaId())
      .thenTheStoredHighScoreIs(undefined)
      .thenTheSavedGameTextIs(text)
      .thenAdaHasNoSavedGame()
      .thenTheLogKeepsTheFailedMoves('Login', 1);
  });

  it('should_keep_the_saved_game_of_the_user_when_the_user_already_has_one_for_that_slot', async () => {
    const ofTheUser = continuableSavedGameTextOf(100);
    const ofNoAccount = continuableSavedGameTextOf(900);
    const ofAnotherFigure = continuableSavedGameTextOf(700);
    const api = new AnonymousSavedGameTestingApi()
      .givenTheSavedGameTextOfAda(ofTheUser, FigureMother.hex())
      .givenTheSavedGameText(ofNoAccount, FigureMother.hex())
      .givenTheSavedGameText(ofAnotherFigure, FigureMother.square());

    await api.whenThePlayerSignsUp();

    api
      .thenTheSavedGameTextOfAdaIsAt(FigureMother.hex(), ofTheUser)
      .thenTheSavedGameTextIs(ofNoAccount, FigureMother.hex())
      .thenTheSavedGameTextOfAdaIsAt(FigureMother.square(), ofAnotherFigure)
      .thenTheSavedGameTextIs(undefined, FigureMother.square());
  });
});
