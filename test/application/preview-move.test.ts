/** @jest-environment node */
import { A } from '../support/variants/hexa-fit/fit-game';
import { GameMoveMother } from '../support/mothers/game-move-mother';
import { PreviewMoveTestingApi } from '../support/testing-api/game/preview-move-testing-api';

// `PreviewMove` asks the rules whether a move would be accepted, without playing it (#291), so the
// game screen colors a dragged piece green or red and repeats no rule (decision 14). The root asks
// its rules through `GameEngine.accepts()`, which plays no turn: the level clock does not start,
// and the state and the undo history stay as they were.

describe('PreviewMove', () => {
  it('should_answer_true_when_preview_move_asks_about_a_valid_move', async () => {
    const api = await new PreviewMoveTestingApi()
      .givenAStartedFitLevelOfThreeDominoes()
      .whenTheMoveIsPreviewed(GameMoveMother.placeA());

    api.thenItSucceedsWith(true);
  });

  it('should_answer_false_when_preview_move_asks_about_an_invalid_move', async () => {
    // The domino at the last column of the row of six cells would leave the board.
    const api = await new PreviewMoveTestingApi()
      .givenAStartedFitLevelOfThreeDominoes()
      .whenTheMoveIsPreviewed(GameMoveMother.fitDomino(A, 5));

    api.thenItSucceedsWith(false);
  });

  it('should_change_neither_the_state_nor_the_level_time_when_a_move_is_previewed', async () => {
    const api = new PreviewMoveTestingApi().givenAStartedFitLevelOfThreeDominoes();
    await api.whenTheGameIsRead();

    await api.whenTheMoveIsPreviewed(GameMoveMother.placeA());
    await api.whenTimePasses(5_000);

    api
      .thenItSucceedsWith(true)
      .thenTheGameIsAsItWasRead()
      .thenThePlayTimeIs(0)
      .thenTheGameHasNoMoveToUndo();
  });

  // Many previews, valid and invalid, still play no turn: no state, no time, no undo, no event.
  it('should_keep_the_game_its_time_and_its_events_when_many_moves_are_previewed', async () => {
    const api = new PreviewMoveTestingApi().givenAStartedFitLevelOfThreeDominoes();
    await api.whenTheGameIsRead();

    await api.whenTheMovesArePreviewed([
      GameMoveMother.placeA(),
      GameMoveMother.fitDomino(A, 5),
      GameMoveMother.placeB(),
      GameMoveMother.placeC(),
      GameMoveMother.placeA(),
    ]);
    await api.whenTimePasses(5_000);

    api
      .thenItSucceedsWith(true)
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

    api.thenItSucceedsWith(false);
  });

  // GEN-09: an ended game accepts no move. The rules alone would take the domino A off the row.
  it('should_answer_false_when_the_game_has_ended', async () => {
    const api = await new PreviewMoveTestingApi()
      .givenAStartedFitLevelOfThreeDominoes()
      .givenTheThreeDominoesArePlaced([
        GameMoveMother.placeA(),
        GameMoveMother.placeB(),
        GameMoveMother.placeC(),
      ])
      .whenTheMoveIsPreviewed(GameMoveMother.removeA());

    api.thenItSucceedsWith(false);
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
