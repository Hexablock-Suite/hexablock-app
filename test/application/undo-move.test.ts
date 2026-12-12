/** @jest-environment node */
import { FitMoveMother } from '../support/mothers/move-fit-mother';
import { MergeReplayTestingApi } from '../support/testing-api/moves/merge-replay-testing-api';
import { MergeUndoneScoreTestingApi } from '../support/testing-api/moves/merge-undone-score-testing-api';
import { UndoMoveTestingApi } from '../support/testing-api/moves/undo-move-testing-api';

// `UndoMove` takes back the last move of a variant that has a history (issue 159, APP-FR-08,
// docs/architecture/flows.md use case 4, classes.md decisions 27 and 34).

const placeA = FitMoveMother.firstDomino();
const placeB = FitMoveMother.secondDomino();

// A started Fit game of three dominoes.
const startedFit = () =>
  new UndoMoveTestingApi().givenAThreeDominoFitGame().givenTheGameIsStarted();

// A started Merge game of the seed 7.
const startedMerge = () => new UndoMoveTestingApi().givenAMergeGame(7).givenTheGameIsStarted();

describe('UndoMove', () => {
  it('should_give_back_the_board_after_the_first_move_when_two_moves_are_played_and_one_is_undone', async () => {
    const api = await startedFit()
      .givenAPlayedMove(placeA)
      .givenAPlayedMove(placeB)
      .whenAMoveIsUndone();

    // Since #178 Fit redoes: the undone move can be played again. Fit counts its moves
    // (D26, #180), and the undo takes back the count of the second move.
    api.thenTheAnswerIsThatOfTheMove(1, { canUndo: true, canRedo: true });
  });

  // Issue #234: `UndoMove` and `moveResultOf()` call only the root. The response keeps its shape.
  it('should_give_the_fields_and_values_of_the_start_when_the_only_fit_move_is_undone', async () => {
    const api = await startedFit().givenAPlayedMove(placeA).whenAMoveIsUndone();

    // Since #178 Fit redoes, so only the redo flag differs from the start.
    api.thenTheAnswerIsTheStartWith({ canUndo: false, canRedo: true, hasUndo: true });
  });

  it('should_give_back_the_start_when_the_only_merge_slide_is_undone', async () => {
    const api = await startedMerge().givenAValidSlideIsPlayed().whenAMoveIsUndone();

    // Merge never redoes, so no flag differs from the start.
    api.thenTheAnswerIsTheStartWith({ canUndo: false, canRedo: false, hasUndo: true });
  });

  // The slide draws a tile, so the tile source moves. The undo puts the source back (S3-15).
  // With the seed 1, the next draw of the source gives another cell than the first draw.
  // So a source that stays where it is fails the case.
  it('should_draw_the_same_tile_when_an_undone_merge_slide_is_played_again', async () => {
    const api = await new MergeReplayTestingApi()
      .givenAStartedGameWithTheSeed(1)
      .givenASlideIsPlayed()
      .givenTheSlideIsUndone()
      .whenTheSameSlideIsPlayed();

    api.thenTheCellsAndTheScoreAreThoseOfTheFirstPlay();
  });

  // Issue #179 (APP-FR-08): the undo gives back the photo before the slide, points included.
  // So the final score of the game, which `SaveProgress` keeps as the high score of Merge,
  // does not count the undone slide. The same seed plays the same game with no undo.
  it('should_save_a_high_score_without_the_points_of_the_undone_slide_when_a_merge_game_ends_after_an_undo', async () => {
    const api = await new MergeUndoneScoreTestingApi()
      .givenAGamePlayedToItsEndWithOneUndoneSlide()
      .givenTheSameGamePlayedWithNoUndo()
      .whenTheResultOfTheGameWithTheUndoIsSaved();

    // The undone slide scored, and the undo took its points back.
    api
      .thenTheUndoTookBackThePointsOfTheSlide()
      .thenBothGamesEndWithTheSameScoreAndMoves()
      .thenItSucceedsWith({ newRecord: true })
      .thenTheKeptRecordHasTheScoreOfTheGameWithNoUndo();
  });

  // Lines and Sort keep no history.
  it.each([
    () => new UndoMoveTestingApi().givenALinesGame(),
    () => new UndoMoveTestingApi().givenASortGame(),
  ])('should_return_a_failure_and_change_nothing_when_the_variant_has_no_history', async (game) => {
    const api = await game()
      .givenTheGameIsStarted()
      .givenTheFirstValidMoveIsPlayed()
      .givenTheGameIsRemembered()
      .whenAMoveIsUndone();

    api
      .thenItFailsWith('no-undo')
      .thenTheFailureMessageIs('The variant has no undo.')
      .thenTheGameIsAsRemembered();
  });

  it('should_return_a_no_running_game_failure_when_the_repository_has_no_game', async () => {
    const api = await new UndoMoveTestingApi().givenAMergeGame().whenAMoveIsUndone();

    api.thenItFailsWith('no-running-game').thenTheFailureMessageIs('No game is running.');
  });

  it('should_return_a_failure_and_change_nothing_when_no_move_can_be_undone', async () => {
    const api = await startedMerge().givenTheGameIsRemembered().whenAMoveIsUndone();

    api
      .thenItFailsWith('nothing-to-undo')
      .thenTheFailureMessageIs('No move can be undone.')
      .thenTheGameIsAsRemembered();
  });

  it('should_offer_no_further_undo_when_a_merge_slide_is_undone', async () => {
    const api = await startedMerge()
      .givenAValidSlideIsPlayed()
      .givenAValidSlideIsPlayed()
      .whenAMoveIsUndone();

    api.thenNoFurtherUndoIsPossible();
  });

  it('should_undo_one_move_only_when_the_history_keeps_one_move', async () => {
    const api = await startedMerge()
      .givenAValidSlideIsPlayed()
      .givenTheGameIsRemembered()
      .givenAValidSlideIsPlayed()
      .givenAnUndoneMove()
      .whenAMoveIsUndone();

    api.thenItFailsWith('nothing-to-undo').thenTheGameIsAsRemembered();
  });

  // The game plays 50 moves, so a history that keeps fewer moves refuses one of the 50 undos.
  it('should_undo_every_move_when_the_history_has_no_limit', async () => {
    const api = await startedFit()
      .givenTheGameIsRemembered()
      .givenPlayedMoves(FitMoveMother.firstDominoOnAndOff(25))
      .givenUndoneMoves(49)
      .whenAMoveIsUndone();

    api.thenTheGameIsAsRemembered().thenNoFurtherUndoIsPossible();
  });

  it('should_return_an_undo_failed_failure_and_change_nothing_when_the_game_is_paused', async () => {
    const api = await startedFit()
      .givenAPlayedMove(placeA)
      .givenTheGameIsPaused()
      .givenTheGameIsRemembered()
      .whenAMoveIsUndone();

    api
      .thenItFailsWith('undo-failed')
      .thenTheFailureMessageIs('The game cannot accept an undo in the paused phase.')
      .thenTheGameIsAsRemembered();
  });

  it('should_return_an_undo_failed_failure_when_the_repository_throws', async () => {
    const api = await new UndoMoveTestingApi()
      .givenAGameRepositoryThatCannotRead()
      .whenAMoveIsUndone();

    api.thenItFailsWith('undo-failed').thenTheFailureMessageIs('The repository cannot read.');
  });
});
