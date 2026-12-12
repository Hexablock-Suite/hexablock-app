/** @jest-environment node */
import { Outcome } from '../../src/domain/engine/events/outcome';
import { LineCount } from '../../src/domain/variants/hexa-lines/line-count';
import { square } from '../support/engine/square-topology';
import { LinesMoveMother } from '../support/mothers/move-lines-mother';
import { SquareLinesMovesTestingApi } from '../support/testing-api/moves/lines-moves-testing-api';
import { piece } from '../support/variants/hexa-lines/lines-game';
import { HexAxis } from '../../src/domain/engine/geometry/hex-topology';
import { MergeMoveMother } from '../support/mothers/move-merge-mother';
import { SortMoveMother } from '../support/mothers/move-sort-mother';
import { MergeMovesTestingApi } from '../support/testing-api/moves/merge-moves-testing-api';
import { SortMovesTestingApi } from '../support/testing-api/moves/sort-moves-testing-api';
import { LevelFileMother } from '../support/mothers/level-file-mother';
import { FitMoveMother } from '../support/mothers/move-fit-mother';
import { FitMovesTestingApi } from '../support/testing-api/moves/fit-moves-testing-api';
import { B } from '../support/variants/hexa-fit/fit-game';

// The events of the turn in the answer of `ApplyMove` (#189). The answer of an accepted move
// carries the events of that turn, in order, so the presenter of a game can show a message of
// the move, such as the combo of Hexa Lines, and animate it (#293). Each case plays through
// the real engine.

const { one } = LinesMoveMother;

// A piece of 2 × 2 cells. On a 3 × 3 board with the center filled, no place fits it.
const square2 = () => piece(square(0, 0), square(1, 0), square(0, 1), square(1, 1));

// A 3 × 3 board where a piece of one cell on (0, 0) fills the row 0 and only it. After the clear,
// the center stays filled, so the piece of 2 × 2 cells of the tray fits nowhere: the game ends.
const lastClear = () =>
  new SquareLinesMovesTestingApi().givenABoard(3, {
    filled: [square(1, 0), square(2, 0), square(1, 1)],
    tray: [one(), square2()],
  });

describe('ApplyMove gives the events of the turn', () => {
  it('should_give_the_events_of_the_turn_in_order_when_apply_move_accepts_a_lines_move', async () => {
    const api = await lastClear().whenAPieceIsPlaced(square(0, 0));

    api
      .thenTheOutcomeIs(Outcome.gameOver)
      .thenAnEventPlacesAPieceOn(0, [square(0, 0)])
      .thenAnEventClearsLines(1, LineCount.of(1))
      .thenAnEventSaysTheGameEnded(2, Outcome.gameOver)
      .thenTheAnswerGivesThePublishedEvents(3);
  });

  it('should_give_the_spaces_of_the_placed_piece_when_apply_move_accepts_a_lines_move_that_clears_no_line', async () => {
    // A piece of 2 cells on the empty row 2 leaves (2, 2) free, so no line is full.
    const api = await new SquareLinesMovesTestingApi()
      .givenABoard(3, { filled: [], tray: [piece(square(0, 0), square(1, 0)), one()] })
      .whenAPieceIsPlaced(square(0, 2));

    api
      .thenTheOutcomeIs(Outcome.playing)
      .thenAnEventPlacesAPieceOn(0, [square(0, 2), square(1, 2)])
      .thenTheAnswerGivesThePublishedEvents(1);
  });

  it('should_give_no_events_when_apply_move_rejects_a_move', async () => {
    // The filled cell (1, 0) is under the piece, so the rules reject the placement.
    const api = await lastClear().whenAPieceIsPlaced(square(1, 0));

    api.thenItFailsWith('move-rejected').thenTheAnswerGivesNoEvents();
  });

  it('should_give_each_transfer_with_its_run_in_order_when_a_sort_move_cascades', async () => {
    // The stack of 4 red tiles on a blue tile goes on (1, 0). Its red run moves to the longer red
    // run of (0, 0), which reaches 10 tiles and clears. Then its blue tile is on top, and it moves
    // to the 9 blue tiles of (2, 0), which reach 10 and clear too.
    const api = await new SortMovesTestingApi()
      .givenARow(SortMoveMother.twoClearsInOneTurn())
      .whenAStackIsPlaced(0, 1);

    api
      .thenTheTurnGives([
        'placed blue red red red red on 1,0',
        'run of red red red red from 1,0 to 0,0',
        'cleared on 0,0',
        'run of blue from 1,0 to 2,0',
        'cleared on 2,0',
      ])
      .thenTheAnswerGivesThePublishedEvents(5);
  });

  it('should_give_the_slide_and_new_tile_events_when_apply_move_accepts_a_merge_slide', async () => {
    // On the hexagon of radius 1, the slide forward on q moves the 8 of (-1, 0) onto the 8 of
    // (0, 0), and they make a 16 there. The new tile fills the cell (-1, 0) that the slide
    // emptied (the seed 1 draws a 4), and no slide changes the full board after it, so the game ends.
    const api = await new MergeMovesTestingApi()
      .givenABoard(MergeMoveMother.oneCellLeftAndNoMerge(1))
      .whenAMoveIsPlayed(MergeMoveMother.forward(HexAxis.q));

    api
      .thenTheTurnGives(['slid -1,0>0,0 merged on 0,0', 'made 16', 'added 4 on -1,0', 'game ended'])
      .thenTheAnswerGivesThePublishedEvents(4);
  });

  it('should_give_the_spaces_of_the_fitted_piece_when_apply_move_accepts_a_fit_placement', async () => {
    // On the figure of the invented level `fit-01`, the domino `b` with no turn on (0, 0) covers
    // (0, 0) and (1, 0). The figure keeps free cells, so the game goes on.
    const api = await new FitMovesTestingApi()
      .givenAStartedLevelOfTheFile(LevelFileMother.fit())
      .whenAMoveIsPlayed(FitMoveMother.place(B, 0, 0, 0));

    api.thenTheTurnGives(['fitted on 0,0 1,0']);
  });
});
