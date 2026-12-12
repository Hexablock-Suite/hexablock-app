/** @jest-environment node */
import { Outcome } from '../../src/domain/engine/events/outcome';
import { HexAxis } from '../../src/domain/engine/geometry/hex-topology';
import { GameMoveMother } from '../support/mothers/game-move-mother';
import { MergeMoveMother } from '../support/mothers/move-merge-mother';
import { GameLifecycleTestingApi } from '../support/testing-api/moves/game-lifecycle-testing-api';
import { A } from '../support/variants/hexa-fit/fit-game';
import { placeFrom } from '../support/variants/hexa-sort/sort-game';

// The rules of the game lifecycle of section 12 of docs/REQUIREMENTS.md (issue #566): a rejected
// move, a move after the end, a turn that throws, the events of a move that loses the game, and
// the history of an ended game. Each case enters through `ApplyMove` or `UndoMove` over the
// real engine. Only the event publisher and, in GEN-06, the scoring are doubles.

const { forward, backward, boardOf, oneCellLeftAndNoMerge } = MergeMoveMother;

const lifecycle = () => new GameLifecycleTestingApi();

describe('GEN-04 a rejected move answers move-rejected and changes nothing', () => {
  it('should_answer_move_rejected_and_change_nothing_when_a_fit_move_is_rejected', async () => {
    // The domino on (1, 0) covers (2, 0), and the figure of two cells has no (2, 0).
    const api = await lifecycle()
      .givenAStartedFitGame()
      .whenAMoveIsPlayed(GameMoveMother.fitDomino(A, 1));

    api.thenItFailsWith('move-rejected').thenTheGameIsAsBeforeTheCall().thenThePhaseIs('playing');
  });

  it('should_answer_move_rejected_and_change_nothing_when_a_sort_move_is_rejected', async () => {
    // The board has the columns 0 and 1, so the column 2 is outside it.
    const api = await lifecycle().givenAStartedSortGame().whenAMoveIsPlayed(placeFrom(0, 2));

    api.thenItFailsWith('move-rejected').thenTheGameIsAsBeforeTheCall().thenThePhaseIs('playing');
  });

  it('should_answer_move_rejected_and_change_nothing_when_a_merge_slide_is_rejected', async () => {
    // The tile lies on the forward edge of its line, so the slide forward on q changes nothing.
    const api = await lifecycle()
      .givenAMergeBoard(boardOf([[1, 0, 2]], 2, 1))
      .whenAMoveIsPlayed(forward(HexAxis.q));

    api.thenItFailsWith('move-rejected').thenTheGameIsAsBeforeTheCall().thenThePhaseIs('playing');
  });
});

describe('GEN-05 a finished game accepts no more moves', () => {
  it('should_return_a_move_failed_failure_and_change_nothing_when_a_move_follows_a_game_over', async () => {
    // The slide forward on q fills the board, and no slide changes it after the new tile.
    const api = await lifecycle()
      .givenAMergeBoard(oneCellLeftAndNoMerge(1))
      .givenAPlayedMove(forward(HexAxis.q))
      .whenAMoveIsPlayed(backward(HexAxis.q));

    api
      .thenItFailsWith('move-failed')
      .thenTheFailureMessageIs('The game cannot accept a move in the game-over phase.')
      .thenTheGameIsAsBeforeTheCall()
      .thenThePhaseIs('game-over');
  });
});

describe('GEN-06 a turn that throws saves no part of the turn', () => {
  it('should_draw_the_same_piece_when_a_turn_that_threw_is_played_again', async () => {
    // The seeded tile source of the board draws the new tile of the slide. The first turn draws
    // it on a copy, and then the scoring throws.
    const board = () => boardOf([[-1, 0, 2]], 2, 7);
    const api = await lifecycle()
      .givenAMergeBoardWhoseFirstScoringThrows(board())
      .givenATurnThatThrows(forward(HexAxis.q))
      .givenTheSlidePlayedOnAGameWithNoFailure(board(), forward(HexAxis.q))
      .whenAMoveIsPlayed(forward(HexAxis.q));

    api.thenTheGivenTurnFailedWith('move-failed').thenTheTilesAreThoseOfTheGameWithNoFailure();
  });
});

describe('GEN-07 the events of a move arrive once, in order, with the end of the game last', () => {
  it('should_deliver_game_ended_with_the_game_over_outcome_last_when_a_move_loses_the_game', async () => {
    // The slide merges two tiles of 8 and adds one tile, and then no slide changes the board.
    const api = await lifecycle()
      .givenAMergeBoard(oneCellLeftAndNoMerge(1))
      .whenAMoveIsPlayed(forward(HexAxis.q));

    api
      .thenTheOutcomeIs(Outcome.gameOver)
      .thenTheEventCountIs(4)
      .thenTheAnswerGivesThePublishedEvents(4)
      .thenTheLastEventSaysTheGameEnded(Outcome.gameOver);
  });
});

describe('GEN-10 an ended game drops its history', () => {
  it('should_answer_nothing_to_undo_when_a_merge_game_ends_with_game_over', async () => {
    const api = await lifecycle()
      .givenAMergeBoard(oneCellLeftAndNoMerge(1))
      .givenAPlayedMove(forward(HexAxis.q))
      .whenTheLastMoveIsUndone();

    api
      .thenItFailsWith('nothing-to-undo')
      .thenTheGameIsAsBeforeTheCall()
      .thenThePhaseIs('game-over');
  });
});
