/** @jest-environment node */
import { square, type SquareCoord } from '../support/engine/square-topology';
import { LinesMoveMother } from '../support/mothers/move-lines-mother';
import {
  HexLinesMovesTestingApi,
  SquareLinesMovesTestingApi,
} from '../support/testing-api/moves/lines-moves-testing-api';
import { piece } from '../support/variants/hexa-lines/lines-game';

// The clearing and score rules of Hexa Lines, LIN-09 to LIN-15 of section 12 of
// `docs/REQUIREMENTS.md` (issue #559). Each case plays its moves through `ApplyMove` on the real
// engine, with the rules and the scoring that `LinesFactory` gives a game, as the composition root
// builds them. The Testing API keeps the events and reads each one as a listener of the edge does.
// The cases start from a chosen board, because a match of the factory draws its pieces from a seed.

const { hexAt, hexKeys, hexLineOf, hexDot, one, three, row0AndRow3OpenAtColumn0 } = LinesMoveMother;

// A hexagon with the `filled` cells and a tray of one-cell pieces.
function gameWithCenterOpen(filled: readonly ReturnType<typeof hexAt>[]) {
  return new HexLinesMovesTestingApi().givenABoard(2, { filled, tray: [hexDot(), hexDot()] });
}

// The answer of a placement on the center that fills the line of 3 cells with the ends `ends`.
function oneClearedLine([first, last]: ReturnType<typeof hexLineOf>) {
  return {
    cleared: [{ lines: 1, cells: hexKeys([first, hexAt(0, 0), last]) }],
    occupied: [],
    outcome: 'playing',
  };
}

// A square board of `size` × `size` with the `filled` cells and the `tray`.
function squareGame(
  size: number,
  filled: readonly SquareCoord[],
  tray: ReturnType<typeof piece<SquareCoord>>[],
  source: ReturnType<typeof piece<SquareCoord>>[] = [],
) {
  return new SquareLinesMovesTestingApi().givenABoard(size, { filled, tray, source });
}

describe('LIN-09 a full line on any axis clears', () => {
  it('should_clear_the_line_when_a_placement_fills_a_line_on_the_first_hex_axis', async () => {
    const api = await gameWithCenterOpen(hexLineOf('q')).whenAPieceIsPlaced(hexAt(0, 0));

    api.thenThePlacementShows(oneClearedLine(hexLineOf('q')));
  });

  it('should_clear_the_line_when_a_placement_fills_a_line_on_the_second_hex_axis', async () => {
    const api = await gameWithCenterOpen(hexLineOf('r')).whenAPieceIsPlaced(hexAt(0, 0));

    api.thenThePlacementShows(oneClearedLine(hexLineOf('r')));
  });

  it('should_clear_the_line_when_a_placement_fills_a_line_on_the_third_hex_axis', async () => {
    const api = await gameWithCenterOpen(hexLineOf('s')).whenAPieceIsPlaced(hexAt(0, 0));

    api.thenThePlacementShows(oneClearedLine(hexLineOf('s')));
  });

  it('should_keep_the_line_when_one_cell_of_it_stays_empty', async () => {
    // The line of the axis q through the center keeps its cell (1, 0) empty.
    const api = await gameWithCenterOpen([hexAt(-1, 0)]).whenAPieceIsPlaced(hexAt(0, 0));

    api.thenThePlacementShows({
      cleared: [],
      occupied: hexKeys([hexAt(-1, 0), hexAt(0, 0)]),
      outcome: 'playing',
    });
  });
});

describe('LIN-10 several lines in one placement count and a shared cell clears once', () => {
  // A piece of one cell on (0, 0) fills the row 0 and the column 0 of a 3 × 3 board at once.
  // The two lines share the cell (0, 0) (D24). The hexagon of 7 cells cannot hold these cases:
  // the ends of two of its lines fill a run of 2 cells of the third axis, so the placement there
  // clears 4 lines.
  const twoLinesOpenAtTheCorner = () =>
    squareGame(3, [square(1, 0), square(2, 0), square(0, 1), square(0, 2)], [one(), one()]);

  it('should_clear_two_lines_in_one_event_when_one_placement_fills_two_crossing_lines', async () => {
    const api = await twoLinesOpenAtTheCorner().whenAPieceIsPlaced(square(0, 0));

    // The first event is the `PiecePlaced` of the placement.
    api.thenTheEventCountIs(2).thenAnEventClearsLines(1, 2);
  });

  it('should_clear_the_shared_cell_once_when_one_placement_fills_two_crossing_lines', async () => {
    const api = await twoLinesOpenAtTheCorner().whenAPieceIsPlaced(square(0, 0));

    api.thenAnEventClearsExactlyTheCells(1, [
      square(0, 0),
      square(1, 0),
      square(2, 0),
      square(0, 1),
      square(0, 2),
    ]);
  });

  it('should_leave_the_board_empty_when_two_crossing_lines_hold_every_filled_cell', async () => {
    const api = await twoLinesOpenAtTheCorner().whenAPieceIsPlaced(square(0, 0));

    api.thenTheCellCountIs(0);
  });
});

describe('LIN-11 each placed cell gives 1 point', () => {
  it('should_give_5_points_when_a_piece_of_5_cells_clears_no_line', async () => {
    // The piece covers 5 cells of the row 0 of a 6 × 6 board, so the row keeps one free cell.
    const five = piece(square(0, 0), square(1, 0), square(2, 0), square(3, 0), square(4, 0));

    const api = await squareGame(6, [], [five, one()]).whenAPieceIsPlaced(square(0, 0));

    api.thenNoLineIsCleared().thenTheScoreIs(5);
  });
});

describe('LIN-12 each cleared line adds 10 points', () => {
  it('should_add_10_points_of_line_bonus_when_a_placement_clears_1_line', async () => {
    const api = await squareGame(
      3,
      [square(1, 0), square(2, 0)],
      [one(), one()],
    ).whenAPieceIsPlaced(square(0, 0));

    // 1 point for the placed cell and 10 points for the row 0.
    api.thenTheScoreIs(11);
  });

  it('should_add_no_bonus_when_a_placement_clears_no_line', async () => {
    const api = await squareGame(3, [square(1, 0)], [one(), one()]).whenAPieceIsPlaced(
      square(0, 0),
    );

    api.thenNoLineIsCleared().thenTheScoreIs(1);
  });
});

describe('LIN-13 the line bonus is multiplied by lines + streak - 1', () => {
  it('should_double_the_bonus_when_a_placement_clears_2_lines_with_a_streak_of_1', async () => {
    // A piece of one cell on (0, 0) fills the row 0 and the column 0.
    const api = await squareGame(
      3,
      [square(1, 0), square(2, 0), square(0, 1), square(0, 2)],
      [one(), one()],
    ).whenAPieceIsPlaced(square(0, 0));

    // 1 point for the cell, and a bonus of 20 points times 2 + 1 - 1.
    api.thenTheScoreIs(41);
  });

  it('should_double_the_bonus_when_a_second_placement_in_a_row_clears_1_line', async () => {
    const api = await squareGame(4, row0AndRow3OpenAtColumn0(), [one(), one(), one()])
      .givenAPlacedPiece(square(0, 3))
      .whenAPieceIsPlaced(square(0, 0));

    // The first placement: 1 + 10 × (1 + 1 - 1). The second: 1 + 10 × (1 + 2 - 1).
    api.thenTheScoreIs(11 + 21);
  });

  it('should_multiply_the_bonus_by_lines_plus_streak_minus_1_when_a_placement_clears_2_lines_in_a_streak_of_2', async () => {
    // The first placement fills the row 3. Then a piece of two cells in the column 0,
    // on (0, 0) and (0, 1), fills the rows 0 and 1. The columns keep free cells.
    const twoInAColumn = piece(square(0, 0), square(0, 1));
    const api = await squareGame(
      4,
      [...row0AndRow3OpenAtColumn0(), square(1, 1), square(2, 1), square(3, 1)],
      [one(), twoInAColumn, one()],
    )
      .givenAPlacedPiece(square(0, 3))
      .whenAPieceIsPlaced(square(0, 0));

    // The first placement gives 11 points. The second gives 2 points for the cells,
    // and a bonus of 20 points times 2 + 2 - 1.
    api.thenTheScoreIs(11 + 2 + 60);
  });
});

describe('LIN-14 the streak grows with each clearing placement and restarts at 0', () => {
  it('should_restart_the_streak_when_a_placement_that_clears_nothing_comes_between_two_that_clear', async () => {
    const api = await squareGame(4, row0AndRow3OpenAtColumn0(), [one(), one(), one()])
      .givenAPlacedPiece(square(0, 3))
      .givenAPlacedPiece(square(2, 2))
      .whenAPieceIsPlaced(square(0, 0));

    // The first two placements give 11 points and 1 point.
    // The third placement clears 1 line in a streak of 1 again: 1 + 10 × (1 + 1 - 1).
    api.thenTheScoreIs(11 + 1 + 11);
  });
});

describe('LIN-15 the game ends when no tray piece fits after the clear and the refill', () => {
  it('should_answer_game_over_when_no_piece_of_the_tray_fits_after_the_move', async () => {
    // Each row keeps a filled cell, and the placement on (1, 0) fills no line.
    const api = await squareGame(
      3,
      [square(0, 0), square(1, 1), square(2, 2)],
      [one(), three()],
    ).whenAPieceIsPlaced(square(1, 0));

    api.thenTheOutcomeIs('game-over').thenOneGameEndedEventSays('game-over');
  });

  it('should_keep_playing_when_only_the_cells_of_the_cleared_line_make_room', async () => {
    // The placement on (0, 0) fills the row 0. The rows 1 and 2 keep a filled cell,
    // so the piece of 3 cells fits only on the cleared row 0.
    const api = await squareGame(
      3,
      [square(1, 0), square(2, 0), square(0, 1), square(2, 2)],
      [one(), three()],
    ).whenAPieceIsPlaced(square(0, 0));

    api.thenTheOutcomeIs('playing');
  });
});

describe('Hexa Lines rejects overlapping and out-of-board placements', () => {
  it('should_reject_a_piece_over_an_occupied_cell_when_the_piece_overlaps_the_board', async () => {
    const api = await squareGame(3, [square(0, 0)], [one(), one()]).whenAPieceIsPlaced(
      square(0, 0),
    );

    api.thenItFailsWith('move-rejected');
  });

  it('should_reject_a_piece_outside_the_figure_when_its_origin_is_out_of_bounds', async () => {
    const api = squareGame(3, [], [one(), one()]);

    await api.whenAPieceIsPlaced(square(3, 0));

    api.thenItFailsWith('move-rejected');
  });

  it('should_reject_a_preview_when_the_origin_is_out_of_bounds', async () => {
    const api = squareGame(3, [], [one(), one()]);

    await api.whenAPiecePlacementIsPreviewed(square(3, 0));

    api.thenThePreviewRejectsThePlacement();
  });
});

describe('Hexa Lines refills the tray only after its last piece is placed', () => {
  // An empty board, a tray of 3 pieces and 3 more pieces in the source.
  const threePiecesAndThreeMore = () =>
    squareGame(3, [], [one(), one(), one()], [one(), one(), one()]);

  it('should_keep_two_pieces_when_the_first_piece_of_the_tray_is_placed', async () => {
    const api = await threePiecesAndThreeMore().whenAPieceIsPlaced(square(0, 0));

    api.thenTheTraySizeIs(2);
  });

  it('should_keep_one_piece_when_the_second_piece_of_the_tray_is_placed', async () => {
    const api = await threePiecesAndThreeMore()
      .givenAPlacedPiece(square(0, 0))
      .whenAPieceIsPlaced(square(1, 0));

    api.thenTheTraySizeIs(1);
  });

  it('should_draw_three_new_pieces_when_the_last_piece_of_the_tray_is_placed', async () => {
    const api = await threePiecesAndThreeMore()
      .givenAPlacedPiece(square(0, 0))
      .givenAPlacedPiece(square(1, 0))
      .whenAPieceIsPlaced(square(2, 0));

    api.thenTheTraySizeIs(3);
  });
});

describe('Hexa Lines does not apply gravity after clearing a line', () => {
  it('should_leave_other_cells_in_place_when_a_full_line_is_cleared', async () => {
    const api = await squareGame(
      3,
      [square(1, 0), square(2, 0), square(0, 1)],
      [one(), one()],
    ).whenAPieceIsPlaced(square(0, 0));

    api.thenTheOccupiedCellsAre(square(0, 1));
  });
});

// Issue #496: the end check of a turn asks the board for the offsets that put the first cell of a
// tray piece on each free cell. A piece whose first cell is not its origin moves by an offset that
// differs from the coordinate of that cell. On the hexagon of 19 cells, the blockers leave one run
// of 3 free cells on a row, at the east end of row 0. After a piece of one cell goes on `(-2, 0)`,
// the tray holds two pieces of 3 cells in a row whose first cell is `(1, 0)`, and only that run
// takes them: the game goes on.
describe('Hexa Lines end of the game', () => {
  it('should_keep_playing_when_a_tray_piece_fits_only_with_its_first_cell_off_its_origin', async () => {
    const blockers = [hexAt(1, -2), hexAt(1, -1), hexAt(-1, 0), hexAt(-1, 1), hexAt(-1, 2)];
    const run = piece(hexAt(1, 0), hexAt(2, 0), hexAt(3, 0));

    const api = await new HexLinesMovesTestingApi()
      .givenABoard(3, { filled: blockers, tray: [hexDot(), run, run] })
      .whenAPieceIsPlaced(hexAt(-2, 0));

    api.thenTheCellCountIs(blockers.length + 1).thenTheOutcomeIs('playing');
  });
});
