/** @jest-environment node */
import { A, B } from '../support/variants/hexa-fit/fit-game';
import { GameMoveMother } from '../support/mothers/game-move-mother';
import { PreviewMoveTestingApi } from '../support/testing-api/game/preview-move-testing-api';

// `PreviewMove` asks the rules which of some moves they would accept first, without playing any
// (#291, #715), so the game screen colors a dragged piece green or red and repeats no rule
// (decision 14). The root asks its rules through `GameEngine.accepts()`, which plays no turn: the
// level clock does not start, and the state and the undo history stay as they were.

describe('PreviewMove', () => {
  it('should_answer_true_when_preview_move_asks_about_a_valid_move', async () => {
    const api = await new PreviewMoveTestingApi()
      .givenAStartedFitLevelOfThreeDominoes()
      .whenTheMoveIsPreviewed(GameMoveMother.placeA());

    api.thenTheMoveIsAccepted();
  });

  it('should_answer_false_when_preview_move_asks_about_an_invalid_move', async () => {
    // The domino at the last column of the row of six cells would leave the board.
    const api = await new PreviewMoveTestingApi()
      .givenAStartedFitLevelOfThreeDominoes()
      .whenTheMoveIsPreviewed(GameMoveMother.fitDomino(A, 5));

    api.thenNoMoveIsAccepted();
  });

  it('should_change_neither_the_state_nor_the_level_time_when_a_move_is_previewed', async () => {
    const api = new PreviewMoveTestingApi()
      .givenAStartedFitLevelOfThreeDominoes()
      .givenTheGameIsRead();

    await api.whenTheMoveIsPreviewed(GameMoveMother.placeA());
    await api.whenTimePasses(5_000);

    api
      .thenTheMoveIsAccepted()
      .thenTheGameIsAsItWasRead()
      .thenThePlayTimeIs(0)
      .thenTheGameHasNoMoveToUndo();
  });

  // Many previews, valid and invalid, still play no turn: no state, no time, no undo, no event.
  it('should_keep_the_game_its_time_and_its_events_when_many_moves_are_previewed', async () => {
    const api = new PreviewMoveTestingApi()
      .givenAStartedFitLevelOfThreeDominoes()
      .givenTheGameIsRead();

    await api.whenTheMoveIsPreviewed(GameMoveMother.placeA());
    await api.whenTheMoveIsPreviewed(GameMoveMother.fitDomino(A, 5));
    await api.whenTheMoveIsPreviewed(GameMoveMother.placeB());
    await api.whenTheMoveIsPreviewed(GameMoveMother.placeC());
    await api.whenTheMoveIsPreviewed(GameMoveMother.placeA());
    await api.whenTimePasses(5_000);

    api
      .thenTheMoveIsAccepted()
      .thenTheGameIsAsItWasRead()
      .thenThePlayTimeIs(0)
      .thenTheGameHasNoMoveToUndo()
      .thenTheGameRecordedNoEvent();
  });

  // GEN-09: a paused game accepts no move, so the preview answers no.
  it('should_answer_false_when_the_game_is_paused', async () => {
    const api = await new PreviewMoveTestingApi()
      .givenAStartedFitLevelOfThreeDominoes()
      .givenAPausedGame()
      .whenTheMoveIsPreviewed(GameMoveMother.placeA());

    api.thenNoMoveIsAccepted();
  });

  // GEN-09: an ended game accepts no move. The rules alone would take the domino A off the row.
  it('should_answer_false_when_the_game_has_ended', async () => {
    const api = await new PreviewMoveTestingApi()
      .givenAStartedFitLevelOfThreeDominoes()
      .givenTheThreeDominoesArePlaced()
      .whenTheMoveIsPreviewed(GameMoveMother.removeA());

    api.thenNoMoveIsAccepted();
  });

  // The pointer of a triangle board gives up to three places for one drop. The rules choose the
  // first that they accept, so the position is neither the last accepted one nor the first one.
  it('should_answer_the_first_accepted_move_when_preview_move_asks_about_several_moves', async () => {
    // The first domino leaves the board. The next two dominoes fit.
    const api = await new PreviewMoveTestingApi()
      .givenAStartedFitLevelOfThreeDominoes()
      .whenTheMovesAreAsked([
        GameMoveMother.fitDomino(A, 5),
        GameMoveMother.placeB(),
        GameMoveMother.placeA(),
      ]);

    api.thenTheFirstAcceptedMoveIs(1);
  });

  it('should_answer_no_move_when_preview_move_asks_about_several_invalid_moves', async () => {
    const api = await new PreviewMoveTestingApi()
      .givenAStartedFitLevelOfThreeDominoes()
      .whenTheMovesAreAsked([GameMoveMother.fitDomino(A, 5), GameMoveMother.fitDomino(B, 5)]);

    api.thenNoMoveIsAccepted();
  });

  it('should_return_a_no_running_game_failure_when_no_game_is_running', async () => {
    const api = await new PreviewMoveTestingApi()
      .givenAFitLevelOfThreeDominoes()
      .whenTheMoveIsPreviewed(GameMoveMother.placeA());

    api.thenItFailsWith('no-running-game').thenTheFailureMessageIs('No game is running.');
  });

  it('should_return_a_read_failed_failure_when_the_repository_throws', async () => {
    const api = await new PreviewMoveTestingApi()
      .givenAGameRepositoryThatCannotRead()
      .whenTheMoveIsPreviewed(GameMoveMother.placeA());

    api.thenItFailsWith('read-failed').thenTheFailureMessageIs('The repository cannot read.');
  });
});
