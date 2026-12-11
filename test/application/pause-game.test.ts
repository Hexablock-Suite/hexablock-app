/** @jest-environment node */
import { FitMoveMother } from '../support/mothers/move-fit-mother';
import { GameMoveMother } from '../support/mothers/game-move-mother';
import { LevelTimeTestingApi } from '../support/testing-api/game/level-time-testing-api';
import { PauseGameTestingApi } from '../support/testing-api/moves/pause-game-testing-api';

// `PauseGame` and `ResumeGame` pause and resume the running game (#295). They give a use case to
// the two rules of the pause: GEN-09 and TIM-04 of section 12 of docs/REQUIREMENTS.md.

const placeA = FitMoveMother.firstDomino();
const placeB = FitMoveMother.secondDomino();

// A started Fit game of three dominoes with its first move played.
const fitAfterOneMove = () =>
  new PauseGameTestingApi()
    .givenAThreeDominoFitGame()
    .givenTheGameIsStarted()
    .givenAPlayedMove(placeA);

describe('PauseGame and ResumeGame', () => {
  // GEN-09: a paused game accepts no move. The cases of the undo and the redo of a paused game
  // are in undo-move.test.ts and redo-move.test.ts.
  it('should_return_a_move_failed_failure_and_change_nothing_when_a_move_is_played_on_a_paused_game', async () => {
    const api = await fitAfterOneMove()
      .givenTheGameIsPaused()
      .givenTheGameIsRemembered()
      .whenAMoveIsPlayed(placeB);

    api
      .thenItFailsWith('move-failed')
      .thenTheFailureMessageIs('The game cannot accept a move in the paused phase.')
      .thenTheGameIsAsRemembered();
  });

  it('should_pause_the_running_game_when_the_player_pauses', async () => {
    const api = await fitAfterOneMove().givenTheGameIsRemembered().whenTheGameIsPaused();

    api.thenEveryPauseAndResumeSucceeds();
  });

  it('should_accept_a_move_when_a_paused_game_is_resumed', async () => {
    const api = await fitAfterOneMove().givenTheGameIsRemembered().whenTheGameIsPaused();
    await api.whenTheGameIsResumed();
    api.thenEveryPauseAndResumeSucceeds().thenTheGameIsAsRemembered();

    await api.whenAMoveIsPlayed(placeB);

    api.thenItSucceeds();
  });

  it('should_return_a_no_running_game_failure_when_the_player_pauses_without_a_running_game', async () => {
    const api = await new PauseGameTestingApi().givenAThreeDominoFitGame().whenTheGameIsPaused();

    api.thenThePauseAnswersFailWith(['no-running-game', 'No game is running.']);
  });

  it('should_return_a_no_running_game_failure_when_the_player_resumes_without_a_running_game', async () => {
    const api = await new PauseGameTestingApi().givenAThreeDominoFitGame().whenTheGameIsResumed();

    api.thenThePauseAnswersFailWith(['no-running-game', 'No game is running.']);
  });

  it('should_return_a_pause_failed_failure_when_the_repository_throws_during_pause', async () => {
    const api = await new PauseGameTestingApi()
      .givenAGameRepositoryThatCannotRead()
      .whenTheGameIsPaused();

    api.thenThePauseAnswersFailWith(['pause-failed', 'The repository cannot read.']);
  });

  it('should_return_a_resume_failed_failure_when_the_repository_throws_during_resume', async () => {
    const api = await new PauseGameTestingApi()
      .givenAGameRepositoryThatCannotRead()
      .whenTheGameIsResumed();

    api.thenThePauseAnswersFailWith(['resume-failed', 'The repository cannot read.']);
  });
});

describe('The time of a paused level', () => {
  // TIM-04: the time that a game is paused does not count in the time of a level.
  it('should_leave_the_paused_time_out_of_the_elapsed_time_when_a_level_is_paused_and_resumed', async () => {
    const api = await new LevelTimeTestingApi()
      .givenAStartedFitLevelOfThreeDominoes()
      .whenTheMoveIsPlayed(GameMoveMother.placeA());
    await api.whenTimePasses(1_000);
    await api.whenTheGameIsPaused();
    await api.whenTimePasses(60_000);
    await api.whenTheGameIsResumed();
    await api.whenTimePasses(2_000);

    await api.whenTheMoveIsPlayed(GameMoveMother.placeB());

    api.thenEveryCallSucceeds().thenTheAnswerTook(3_000);
  });
});
