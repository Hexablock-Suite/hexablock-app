/** @jest-environment node */
import { LevelFileMother } from '../support/mothers/level-file-mother';
import { FitMoveMother } from '../support/mothers/move-fit-mother';
import { FitMovesTestingApi } from '../support/testing-api/moves/fit-moves-testing-api';
import { A, B, C } from '../support/variants/hexa-fit/fit-game';

// The place, turn, remove, move count and no-defeat rules of Hexa Fit, FIT-01 to FIT-13 of section
// 12 of `docs/REQUIREMENTS.md` (issue #560). Each case plays its moves through `ApplyMove` on the
// real engine. Most cases start the invented level `fit-01` of `LevelFileMother.fit()` through
// `StartGame`, so no case reads a bundled level (issue #639). Its figure has the 6 cells (0, 0),
// (1, 0), (2, 0), (0, 1), (1, 1) and (2, 1). Its pieces are `a`, a triangle of 3 cells, `b`, a
// domino, and `c`, one cell. A rejected move gives no state, so a case then plays one valid move
// and reads the state after it. The cases of FIT-03, FIT-07, FIT-10 and FIT-19 are in
// `apply-move-fit-pieces.test.ts` and `start-game-fit-level.test.ts` (issue #579).

const { place, rotate, remove } = FitMoveMother;

// A new game of the invented level `fit-01`.
const fit01 = () => new FitMovesTestingApi().givenAStartedLevelOfTheFile(LevelFileMother.fit());

describe('FIT-01 a piece is placed only inside the figure', () => {
  it('should_answer_move_rejected_when_one_cell_of_a_fit_piece_leaves_the_figure', async () => {
    const api = await fit01().whenAMoveIsPlayed(place(B, 0, 2, 0));

    api.thenItFailsWith('move-rejected');
  });

  it('should_keep_the_board_unchanged_when_a_fit_piece_leaves_the_figure', async () => {
    const api = fit01().givenARefusedMove(place(B, 0, 2, 0));

    await api.whenAMoveIsPlayed(place(C, 0, 0, 0));

    api
      .thenTheGivenMovesWereRejected()
      .thenTheMoveShows({ cells: ['0,0:c'], tray: ['a', 'b'], placed: ['c'], moves: 1 });
  });
});

describe('FIT-02 two pieces never overlap', () => {
  it('should_answer_move_rejected_when_a_fit_piece_overlaps_a_placed_piece', async () => {
    const api = await fit01()
      .givenAPlayedMove(place(A, 0, 0, 0))
      .whenAMoveIsPlayed(place(B, 0, 1, 0));

    api.thenItFailsWith('move-rejected');
  });

  it('should_keep_the_placed_piece_when_an_overlapping_fit_piece_is_refused', async () => {
    const api = fit01()
      .givenAPlayedMove(place(A, 0, 0, 0))
      .givenARefusedMove(place(B, 0, 1, 0));

    await api.whenAMoveIsPlayed(place(C, 0, 2, 1));

    api.thenTheGivenMovesWereRejected().thenTheMoveShows({
      cells: ['0,0:a', '0,1:a', '1,0:a', '2,1:c'],
      tray: ['b'],
      placed: ['a', 'c'],
      moves: 2,
    });
  });
});

describe('FIT-04 a piece turns in steps of the topology', () => {
  it('should_place_the_turned_cells_when_a_fit_piece_is_placed_with_a_rotation', async () => {
    // One step of 60 degrees turns the cell (1, 0) of `b` to (0, 1).
    const api = await fit01().whenAMoveIsPlayed(place(B, 1, 2, 0));

    api.thenTheFilledCellsAre(['2,0:b', '2,1:b']);
  });

  it('should_place_the_unturned_cells_when_a_fit_piece_is_placed_with_a_full_turn', async () => {
    // Six steps of 60 degrees are a full turn on hexagons.
    const api = await fit01().whenAMoveIsPlayed(place(B, 6, 0, 0));

    api.thenTheFilledCellsAre(['0,0:b', '1,0:b']);
  });
});

// Every turn of the piece, with its origin on every cell of the figure. One case plays one of them.
describe.each(FitMoveMother.everyPlacementOnTheMirrorFigure(A))(
  'FIT-05 pieces are never mirrored, only turned: $name',
  ({ move }) => {
    it('should_answer_move_rejected_when_a_piece_fits_only_as_its_mirror_image', async () => {
      const api = await new FitMovesTestingApi()
        .givenAStartedGameOfTheLevel(FitMoveMother.mirrorLevel())
        .whenAMoveIsPlayed(move);

      api.thenItFailsWith('move-rejected');
    });
  },
);

describe('FIT-06 a placed piece turns only when the turned piece fits', () => {
  it('should_turn_the_piece_when_the_turned_piece_fits', async () => {
    const api = await fit01()
      .givenAPlayedMove(place(B, 0, 0, 0))
      .whenAMoveIsPlayed(rotate(B, 1));

    api.thenTheMoveShows({
      cells: ['0,0:b', '0,1:b'],
      tray: ['a', 'c'],
      placed: ['b'],
      moves: 2,
    });
  });

  it('should_answer_move_rejected_when_a_turn_leaves_the_figure', async () => {
    const api = await fit01()
      .givenAPlayedMove(place(B, 0, 0, 0))
      .whenAMoveIsPlayed(rotate(B, 2));

    api.thenItFailsWith('move-rejected');
  });

  it('should_keep_the_piece_when_a_turn_that_leaves_the_figure_is_refused', async () => {
    const api = fit01()
      .givenAPlayedMove(place(B, 0, 0, 0))
      .givenARefusedMove(rotate(B, 2));

    await api.whenAMoveIsPlayed(place(C, 0, 2, 0));

    api.thenTheGivenMovesWereRejected().thenTheMoveShows({
      cells: ['0,0:b', '1,0:b', '2,0:c'],
      tray: ['a'],
      placed: ['b', 'c'],
      moves: 2,
    });
  });

  it('should_answer_move_rejected_when_a_turn_overlaps_another_piece', async () => {
    const api = await fit01()
      .givenAPlayedMove(place(B, 0, 0, 0))
      .givenAPlayedMove(place(C, 0, 0, 1))
      .whenAMoveIsPlayed(rotate(B, 1));

    api.thenItFailsWith('move-rejected');
  });

  it('should_keep_the_placed_piece_when_a_turn_that_overlaps_another_piece_is_refused', async () => {
    const api = fit01()
      .givenAPlayedMove(place(B, 0, 0, 0))
      .givenAPlayedMove(place(C, 0, 0, 1))
      .givenARefusedMove(rotate(B, 1));

    await api.whenAMoveIsPlayed(remove(C));

    api.thenTheGivenMovesWereRejected().thenTheMoveShows({
      cells: ['0,0:b', '1,0:b'],
      tray: ['a', 'c'],
      placed: ['b'],
      moves: 3,
    });
  });
});

describe('FIT-08 a rotation of no net turn is rejected and counts no move', () => {
  it('should_answer_move_rejected_when_a_placed_piece_is_rotated_by_zero_steps', async () => {
    const api = await fit01()
      .givenAPlayedMove(place(B, 0, 0, 0))
      .whenAMoveIsPlayed(rotate(B, 0));

    api.thenItFailsWith('move-rejected');
  });

  it('should_answer_move_rejected_when_a_placed_piece_is_rotated_by_a_full_turn', async () => {
    const api = await fit01()
      .givenAPlayedMove(place(B, 0, 0, 0))
      .whenAMoveIsPlayed(rotate(B, 6));

    api.thenItFailsWith('move-rejected');
  });

  it('should_keep_the_move_count_when_a_rotation_turns_a_piece_by_zero_steps', async () => {
    const api = fit01()
      .givenAPlayedMove(place(B, 0, 0, 0))
      .givenARefusedMove(rotate(B, 0));

    await api.whenAMoveIsPlayed(place(C, 0, 2, 0));

    api.thenTheGivenMovesWereRejected().thenTheMoveCountIs(2);
  });

  it('should_keep_the_move_count_when_a_rotation_turns_a_piece_by_a_full_turn', async () => {
    const api = fit01()
      .givenAPlayedMove(place(B, 0, 0, 0))
      .givenARefusedMove(rotate(B, 6));

    await api.whenAMoveIsPlayed(place(C, 0, 2, 0));

    api.thenTheGivenMovesWereRejected().thenTheMoveCountIs(2);
  });
});

describe('FIT-09 removing a placed piece frees its cells and returns it to the tray', () => {
  it('should_free_the_cells_and_return_the_piece_to_the_tray_when_a_placed_piece_is_removed', async () => {
    const api = await fit01()
      .givenAPlayedMove(place(A, 0, 0, 0))
      .givenAPlayedMove(place(B, 1, 2, 0))
      .whenAMoveIsPlayed(remove(A));

    api
      .thenTheMoveShows({
        cells: ['2,0:b', '2,1:b'],
        tray: ['a', 'c'],
        placed: ['b'],
        moves: 3,
      })
      .thenTheFreeCellsAre(['0,0', '0,1', '1,0', '1,1']);
  });
});

describe('FIT-11 each accepted place, turn or removal counts 1 move', () => {
  it('should_count_one_move_when_a_placed_piece_is_turned', async () => {
    const api = fit01().givenAPlayedMoveAndNotesItsCount(place(B, 0, 0, 0));

    await api.whenAMoveIsPlayed(rotate(B, 1));

    api.thenTheGivenMoveCountsAre([1]).thenTheMoveCountIs(2);
  });

  it('should_count_one_move_when_a_placed_piece_is_removed', async () => {
    const api = fit01().givenAPlayedMoveAndNotesItsCount(place(B, 0, 0, 0));

    await api.whenAMoveIsPlayed(remove(B));

    api.thenTheGivenMoveCountsAre([1]).thenTheMoveCountIs(2);
  });

  it('should_keep_the_move_count_when_a_fit_move_is_rejected', async () => {
    const api = fit01()
      .givenAPlayedMove(place(B, 0, 0, 0))
      .givenARefusedMove(place(C, 0, 1, 0))
      .givenARefusedMove(rotate(B, 2))
      .givenARefusedMove(remove(A));

    await api.whenAMoveIsPlayed(place(C, 0, 2, 0));

    api.thenTheGivenMovesWereRejected().thenTheMoveCountIs(2);
  });
});

describe('FIT-13 Hexa Fit has no defeat', () => {
  // The two placements leave the free cells (0, 1), (1, 1) and (2, 1), which form a row,
  // and the triangle `a` is the only piece of the tray.
  it('should_keep_playing_when_no_remaining_piece_fits', async () => {
    const api = await fit01()
      .givenAPlayedMove(place(B, 0, 1, 0))
      .whenAMoveIsPlayed(place(C, 0, 0, 0));

    api.thenTheOutcomeIs('playing');
  });

  it('should_allow_a_removal_when_no_remaining_piece_fits', async () => {
    const api = await fit01()
      .givenAPlayedMove(place(B, 0, 1, 0))
      .givenAPlayedMove(place(C, 0, 0, 0))
      .givenEveryMoveIsRefused(FitMoveMother.everyPlacementOnFit01(A))
      .whenAMoveIsPlayed(remove(B));

    api
      .thenTheGivenMovesWereRejected()
      .thenTheOutcomeIs('playing')
      .thenTheMoveShows({ cells: ['0,0:c'], tray: ['a', 'b'], placed: ['c'], moves: 3 });
  });
});
