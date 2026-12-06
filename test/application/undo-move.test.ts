/** @jest-environment node */
import { Outcome } from '../../src/domain/engine/events/outcome';
import { PlayingPhase } from '../../src/domain/engine/turn/game-phase';
import { ElapsedTime } from '../../src/domain/shared/elapsed-time';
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

    api
      .thenTheFirstTwoMovesFilledDifferentCells()
      .thenTheAnswerAfterTheFirstMoveIs((afterFirst) => ({
        cells: afterFirst.cells,
        freeSpaces: afterFirst.freeSpaces,
        score: afterFirst.score,
        outcome: Outcome.playing,
        canUndo: true,
        // Since #178 Fit redoes: the undone move can be played again.
        canRedo: true,
        hasUndo: true,
        payload: afterFirst.payload,
        // Fit is timed, and this clock does not move.
        elapsedMs: ElapsedTime.ofMs(0),
        // Fit counts its moves (D26, #180). The undo takes back the count of the second move.
        moves: afterFirst.moves,
      }))
      .thenTheRunningBoardHoldsTheCellsOfTheFirstMove()
      .thenTheRunningPhaseIs(PlayingPhase.instance);
  });

  // Issue #234: `UndoMove` and `moveResultOf()` call only the root. The response keeps its shape.
  it('should_give_the_fields_and_values_of_the_start_when_the_only_fit_move_is_undone', async () => {
    const api = await startedFit().givenAPlayedMove(placeA).whenAMoveIsUndone();

    // Since #178 Fit redoes, so only the redo flag differs from the start.
    api
      .thenTheAnswerIsTheStartWith({ canRedo: true })
      .thenTheAnswerHasTheFields([
        'canRedo',
        'canUndo',
        'cells',
        'elapsedMs',
        'freeSpaces',
        'hasUndo',
        'moves',
        'outcome',
        'payload',
        'score',
      ])
      .thenTheHistoryFlagsAre([false, true, true]);
  });

  it('should_give_back_the_same_source_position_when_a_variant_with_a_random_source_undoes_a_move', async () => {
    const api = new MergeReplayTestingApi().givenAStartedGameWithTheSeed(7);

    await api.whenTheFirstValidSlideIsPlayed();
    await api.whenTheSlideIsUndone();
    await api.whenTheSameSlideIsPlayed();

    // The move drew a tile, so the source moved. The undo puts the source back (S3-15).
    // The same slide draws the same new tile again.
    api
      .thenTheSlideMovedTheTileSource()
      .thenTheUndoPutTheTileSourceBack()
      .thenTheUndoGivesTheBoardAndTheScoreOfTheStart()
      .thenTheReplayGivesTheCellsAndTheScoreOfTheFirstPlay();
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

  it('should_return_a_failure_and_change_nothing_when_the_variant_has_no_history', async () => {
    const lines = new UndoMoveTestingApi().givenALinesGame();
    const sort = new UndoMoveTestingApi().givenASortGame();

    for (const api of [lines, sort]) {
      await api
        .givenTheGameIsStarted()
        .givenTheFirstValidMoveIsPlayed()
        .givenTheGameIsRemembered()
        .whenAMoveIsUndone();

      api
        .thenItFailsWith('no-undo')
        .thenTheFailureMessageIs('The variant has no undo.')
        .thenTheGameIsAsRemembered();
    }
  });

  it('should_return_a_no_running_game_failure_when_the_repository_has_no_game', async () => {
    const api = await new UndoMoveTestingApi().givenAMergeGame().whenAMoveIsUndone();

    api.thenItFailsWith('no-running-game').thenTheFailureMessageIs('No game is running.');
  });

  it('should_return_a_failure_and_change_nothing_when_no_move_can_be_undone', async () => {
    const api = await startedMerge().whenAMoveIsUndone();
    api.thenItFailsWith('nothing-to-undo').thenTheFailureMessageIs('No move can be undone.');

    await api
      .givenTheGameIsRemembered('at the start')
      .givenTheFirstValidMoveIsPlayed()
      .givenAnUndoneMove()
      .givenTheGameIsRemembered('before the second undo')
      .whenAMoveIsUndone();

    api
      .thenItFailsWith('nothing-to-undo')
      .thenTheGameIsAsRemembered('before the second undo')
      .thenTheGameIsAsRemembered('at the start')
      .thenTheLastGivenUndoAllowedNoFurtherUndo();
  });

  it('should_undo_one_move_only_when_the_history_keeps_one_move', async () => {
    const api = startedMerge()
      .givenAValidSlideIsPlayed()
      .givenTheGameIsRemembered()
      .givenAValidSlideIsPlayed();

    await api.whenAMoveIsUndone();
    await api.whenAMoveIsUndone();

    api
      .thenTheGameIsAsRemembered()
      .thenTheFirstUndoIsTheLastAndTheSecondFailsWith('nothing-to-undo');
  });

  it('should_undo_every_move_when_the_history_has_no_limit', async () => {
    const api = await startedFit()
      .givenTheGameIsRemembered()
      .givenAPlayedMove(placeA)
      .givenAPlayedMove(placeB)
      .givenAnUndoneMove()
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
