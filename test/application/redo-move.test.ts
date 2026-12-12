import { FitMoveMother } from '../support/mothers/move-fit-mother';
import { RedoMoveTestingApi } from '../support/testing-api/moves/redo-move-testing-api';

// Issue #178: `RedoMove` plays the last undone move of the running game again (APP-FR-08,
// docs/architecture/flows.md, classes.md decisions 4 and 27). It calls only the root:
// `GameEngine.canRedo()` and `GameEngine.redo()`.

const placeA = FitMoveMother.firstDomino();
const placeB = FitMoveMother.secondDomino();

// A started Fit game of three dominoes.
const startedFit = () =>
  new RedoMoveTestingApi().givenAThreeDominoFitGame().givenTheGameIsStarted();

describe('RedoMove', () => {
  // The check of APP-FR-08: in Fit, undo and then redo give back the same board.
  it('should_give_back_the_first_move_when_two_undone_fit_moves_are_redone_once', async () => {
    const api = await startedFit()
      .givenAPlayedMove(placeA)
      .givenAPlayedMove(placeB)
      .givenAnUndoneMove()
      .givenAnUndoneMove()
      .whenAMoveIsRedone();

    api.thenTheAnswerIsThatOfTheMove(1, { canUndo: true, canRedo: true });
  });

  it('should_give_back_the_second_move_when_two_undone_fit_moves_are_redone_twice', async () => {
    const api = await startedFit()
      .givenAPlayedMove(placeA)
      .givenAPlayedMove(placeB)
      .givenTheGameIsRemembered()
      .givenAnUndoneMove()
      .givenAnUndoneMove()
      .givenARedoneMove()
      .whenAMoveIsRedone();

    api
      .thenTheAnswerIsThatOfTheMove(2, { canUndo: true, canRedo: false })
      .thenTheGameIsAsRemembered();
  });

  // Issue #838: a redo gives back the photo after the move and does not play the move again.
  // A second play would record the events of the move again, and an achievement would count twice.
  it('should_record_no_event_when_an_undone_move_is_redone', async () => {
    const api = await startedFit().givenAPlayedMove(placeA).givenAnUndoneMove().whenAMoveIsRedone();

    api
      .thenTheAnswerIsThatOfTheMove(1, { canUndo: true, canRedo: false })
      .thenTheLastGivenMoveRecordedEvents()
      .thenTheRedoRecordedNoEvent();
  });

  it('should_return_a_nothing_to_redo_failure_and_change_nothing_when_no_move_was_undone', async () => {
    const api = await startedFit()
      .givenAPlayedMove(placeA)
      .givenTheGameIsRemembered()
      .whenAMoveIsRedone();

    api
      .thenItFailsWith('nothing-to-redo')
      .thenTheFailureMessageIs('No move can be redone.')
      .thenTheGameIsAsRemembered();
  });

  it('should_return_a_nothing_to_redo_failure_and_change_nothing_when_a_new_move_follows_the_undo', async () => {
    const api = await startedFit()
      .givenAPlayedMove(placeA)
      .givenAnUndoneMove()
      .givenAPlayedMove(placeB)
      .givenTheGameIsRemembered()
      .whenAMoveIsRedone();

    api.thenItFailsWith('nothing-to-redo').thenTheGameIsAsRemembered();
  });

  // Merge undoes one move and never redoes, and Lines has no history (classes.md decision 3).
  it.each([
    () =>
      new RedoMoveTestingApi()
        .givenAMergeGame(7)
        .givenTheGameIsStarted()
        .givenTheFirstValidMoveIsPlayed()
        .givenAnUndoneMove(),
    () =>
      new RedoMoveTestingApi()
        .givenALinesGame()
        .givenTheGameIsStarted()
        .givenTheFirstValidMoveIsPlayed(),
  ])(
    'should_return_a_nothing_to_redo_failure_and_change_nothing_when_the_variant_cannot_redo',
    async (game) => {
      const api = await game().givenTheGameIsRemembered().whenAMoveIsRedone();

      api.thenItFailsWith('nothing-to-redo').thenTheGameIsAsRemembered();
    },
  );

  it('should_return_a_no_running_game_failure_when_the_repository_has_no_game', async () => {
    const api = await new RedoMoveTestingApi().givenAThreeDominoFitGame().whenAMoveIsRedone();

    api.thenItFailsWith('no-running-game').thenTheFailureMessageIs('No game is running.');
  });

  it('should_return_a_redo_failed_failure_and_change_nothing_when_the_game_is_paused', async () => {
    const api = await startedFit()
      .givenAPlayedMove(placeA)
      .givenAnUndoneMove()
      .givenTheGameIsPaused()
      .givenTheGameIsRemembered()
      .whenAMoveIsRedone();

    api
      .thenItFailsWith('redo-failed')
      .thenTheFailureMessageIs('The game cannot accept an undo in the paused phase.')
      .thenTheGameIsAsRemembered();
  });

  it('should_return_a_redo_failed_failure_when_the_repository_throws', async () => {
    const api = await new RedoMoveTestingApi()
      .givenAGameRepositoryThatCannotRead()
      .whenAMoveIsRedone();

    api.thenItFailsWith('redo-failed').thenTheFailureMessageIs('The repository cannot read.');
  });
});
