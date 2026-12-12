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
  // A Merge game with a noted score, played with no account, that Ada took with her sign-in.
  const movedGame = () =>
    new AnonymousSavedGameTestingApi()
      .givenAGameInProgress()
      .givenTheScoreOfTheGameIsNoted()
      .givenThePlayerSignsIn();

  it('should_ask_to_continue_the_moved_game_when_the_screen_opens_after_a_restart', async () => {
    const api = movedGame().givenTheAppHasRestarted();

    await api.whenTheGameScreenOpens();

    api.thenTheScreenAsksToContinue(true);
  });

  it('should_continue_the_moved_game_when_the_player_continues_after_a_restart', async () => {
    const api = movedGame().givenTheAppHasRestarted().givenTheGameScreenIsOpen();

    await api.whenThePlayerContinuesOnTheScreen();

    api.thenTheScreenShowsABoard().thenTheScreenScoreMatchesTheNotedScore();
  });

  it('should_show_the_score_of_the_moved_game_as_the_best_when_the_player_continues_it', async () => {
    const api = movedGame().givenTheAppHasRestarted().givenTheGameScreenIsOpen();

    await api.whenThePlayerContinuesOnTheScreen();

    api.thenTheScreenShowsTheNotedScoreAsItsBest();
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

    api.thenNoSyncRequestCarriesAScore();
  });

  it('should_keep_the_pending_score_when_the_sign_in_moves_the_saved_game', async () => {
    const api = new AnonymousSavedGameTestingApi().givenAGameInProgress();

    await api.whenThePlayerSignsIn();

    api.thenTheSavedPendingScoreIsTheShownScore(SessionMother.adaId());
  });

  it('should_save_no_high_score_when_the_sign_in_moves_a_game_in_progress', async () => {
    const api = new AnonymousSavedGameTestingApi().givenAGameInProgress();

    await api.whenThePlayerSignsIn();

    api.thenTheStoredHighScoreIs(undefined, SessionMother.adaId());
  });

  it('should_keep_the_pending_score_out_of_the_progress_when_the_running_game_goes_on_after_the_sign_in', async () => {
    const api = movedGame();

    await api.whenAMoveIsPlayed();

    api
      .thenTheSavedPendingScoreIsTheShownScore(SessionMother.adaId())
      .thenTheStoredHighScoreIs(undefined, SessionMother.adaId());
  });

  it('should_record_the_score_of_the_moved_game_for_the_user_when_a_new_game_plays_after_the_sign_in', async () => {
    const api = new AnonymousSavedGameTestingApi()
      .givenTheSavedGameText(savedGameTextOf(900))
      .givenThePlayerSignsIn()
      .givenAStartedGame();

    await api.whenAMoveIsPlayed();

    api
      .thenTheStoredHighScoreIs(900, SessionMother.adaId())
      .thenTheStoredHighScoreIs(undefined)
      .thenTheSavedGameTextIs(undefined);
  });

  // The device keeps the session of Grace, and then Ada signs in.
  const savedGameOfGrace = (text: string) =>
    new AnonymousSavedGameTestingApi()
      .givenAKeptSessionOf(SessionMother.grace())
      .givenTheSavedGameText(text);

  it('should_move_the_saved_game_to_the_previous_user_when_a_second_user_signs_in', async () => {
    const text = continuableSavedGameTextOf(900);
    const api = savedGameOfGrace(text);

    await api.whenThePlayerSignsIn();

    api
      .thenTheSavedGameTextOfGraceIs(text)
      .thenTheSavedGameTextIs(undefined)
      .thenAdaHasNoSavedGame();
  });

  it('should_hide_the_saved_game_of_the_previous_user_when_the_screen_of_a_second_user_opens', async () => {
    const api = savedGameOfGrace(continuableSavedGameTextOf(900)).givenThePlayerSignsIn();

    await api.whenTheGameScreenOpens();

    api.thenTheScreenAsksToContinue(false);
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
    const api = new AnonymousSavedGameTestingApi()
      .givenTheSavedGameTextOfAda(ofTheUser)
      .givenTheSavedGameText(ofNoAccount);

    await api.whenThePlayerSignsUp();

    api
      .thenTheSavedGameTextOfAdaIsAt(FigureMother.hex(), ofTheUser)
      .thenTheSavedGameTextIs(ofNoAccount);
  });

  it('should_move_the_saved_game_of_another_figure_when_the_user_already_has_one_for_a_slot', async () => {
    const ofAnotherFigure = continuableSavedGameTextOf(700);
    const api = new AnonymousSavedGameTestingApi()
      .givenTheSavedGameTextOfAda(continuableSavedGameTextOf(100))
      .givenTheSavedGameText(continuableSavedGameTextOf(900))
      .givenTheSavedGameText(ofAnotherFigure, FigureMother.square());

    await api.whenThePlayerSignsUp();

    api
      .thenTheSavedGameTextOfAdaIsAt(FigureMother.square(), ofAnotherFigure)
      .thenTheSavedGameTextIs(undefined, FigureMother.square());
  });
});
