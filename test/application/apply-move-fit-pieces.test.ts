/** @jest-environment node */
import { LevelFileMother } from '../support/mothers/level-file-mother';
import { FitMoveMother } from '../support/mothers/move-fit-mother';
import { FitMovesTestingApi } from '../support/testing-api/moves/fit-moves-testing-api';
import { A, B } from '../support/variants/hexa-fit/fit-game';

// Issue #579, case R3: `ApplyMove` refuses a Fit move that the pieces of the level do not allow
// (FIT-03, FIT-07, FIT-10). The game is the invented level `fit-01` of `LevelFileMother.fit()` on
// the hexagon, started through `StartGame`, so no case reads a bundled level (issue #639). Its
// pieces are `a` (3 cells), `b` (2 cells) and `c` (1 cell), and its witness places `a` at (0, 0)
// and `b`, turned by one step, at (2, 0).

const { place, rotate, remove, placeAPieceOfNoLevel } = FitMoveMother;

// A new game of `fit-01` in which the witness placed `a`.
const gameWithA = () =>
  new FitMovesTestingApi()
    .givenAStartedLevelOfTheFile(LevelFileMother.fit())
    .givenAPlayedMove(place(A, 0, 0, 0));

// `a` at (1, 0) lies on its own cells and on free cells, so only its placement refuses it.
const placeAAgain = () => place(A, 0, 1, 0);

describe('ApplyMove of Hexa Fit with a piece that the level does not allow', () => {
  it('should_answer_move_rejected_when_a_placed_piece_is_placed_again', async () => {
    const api = await gameWithA().whenAMoveIsPlayed(placeAAgain());

    api.thenItFailsWith('move-rejected');
  });

  it('should_answer_move_rejected_when_a_piece_that_the_level_does_not_have_is_placed', async () => {
    const api = await gameWithA().whenAMoveIsPlayed(placeAPieceOfNoLevel());

    api.thenItFailsWith('move-rejected');
  });

  it('should_answer_move_rejected_when_a_piece_off_the_figure_is_turned', async () => {
    const api = await gameWithA().whenAMoveIsPlayed(rotate(B, 1));

    api.thenItFailsWith('move-rejected');
  });

  it('should_answer_move_rejected_when_a_piece_off_the_figure_is_removed', async () => {
    const api = await gameWithA().whenAMoveIsPlayed(remove(B));

    api.thenItFailsWith('move-rejected');
  });

  // A refused move gives no state, so the next witness move shows the state: `a` and `b` lie on
  // the figure after two counted moves, and they fill 5 cells.
  it.each([placeAAgain(), placeAPieceOfNoLevel(), rotate(B, 1), remove(B)])(
    'should_keep_the_pieces_and_the_move_count_when_a_piece_that_the_level_does_not_allow_is_refused',
    async (refused) => {
      const api = await gameWithA()
        .givenARefusedMove(refused)
        .whenAMoveIsPlayed(place(B, 1, 2, 0));

      api
        .thenTheGivenMovesWereRejected()
        .thenThePiecesAre({ placed: ['a', 'b'], moves: 2, filled: 5 });
    },
  );
});
