/** @jest-environment node */
import { HexGeometry } from '../../src/domain/engine/geometry/hex-geometry';
import { Turns } from '../../src/domain/engine/geometry/turns';
import {
  PlaceFitPiece,
  RemoveFitPiece,
  RotateFitPiece,
} from '../../src/domain/variants/hexa-fit/fit-move';
import { PieceId } from '../../src/domain/variants/hexa-fit/piece-id';
import { LevelFileMother } from '../support/mothers/level-file-mother';
import { FitMovesTestingApi } from '../support/testing-api/moves/fit-moves-testing-api';

// Issue #579, case R3: `ApplyMove` refuses a Fit move that the pieces of the level do not allow
// (FIT-03, FIT-07, FIT-10). The game is the invented level `fit-01` of `LevelFileMother.fit()` on
// the hexagon, started through `StartGame`, so no case reads a bundled level (issue #639). Its
// pieces are `a` (3 cells), `b` (2 cells) and `c` (1 cell), and its witness places `a` at (0, 0)
// and `b`, turned by one step, at (2, 0). A refused move changes nothing: the next witness move
// then gives a game with two placed pieces and two counted moves.

const geometry = new HexGeometry();
const A = PieceId.of('a');
const B = PieceId.of('b');

const placeA = () => new PlaceFitPiece(A, Turns.of(0), geometry.createCoord([0, 0]));
const placeB = () => new PlaceFitPiece(B, Turns.of(1), geometry.createCoord([2, 0]));

// A new game of `fit-01` in which the witness placed `a`.
function gameWithA() {
  return new FitMovesTestingApi()
    .givenAStartedLevelOfTheFile(LevelFileMother.fit())
    .givenAPlayedMove(placeA());
}

// `a` and `b` lie on the figure after two counted moves, and they fill 5 cells.
const UNCHANGED = { placed: ['a', 'b'], moves: 2, filled: 5 };

// The rejection and the next witness move remain visible in each case: #637 exception
// https://github.com/Hexablock-Suite/hexablock-app/issues/637#issuecomment-7644617115.
describe('ApplyMove of Hexa Fit with a piece that the level does not allow', () => {
  // `a` at (1, 0) lies on its own cells and on free cells, so only its placement refuses it.
  it('should_answer_move_rejected_when_a_placed_piece_is_placed_again', async () => {
    const api = await gameWithA().whenAMoveIsPlayed(
      new PlaceFitPiece(A, Turns.of(0), geometry.createCoord([1, 0])),
    );

    api.thenItFailsWith('move-rejected');
    await api.whenAMoveIsPlayed(placeB());
    api.thenThePiecesAre(UNCHANGED);
  });

  it('should_answer_move_rejected_when_a_piece_that_the_level_does_not_have_is_placed', async () => {
    const api = await gameWithA().whenAMoveIsPlayed(
      new PlaceFitPiece(PieceId.of('z'), Turns.of(0), geometry.createCoord([2, 1])),
    );

    api.thenItFailsWith('move-rejected');
    await api.whenAMoveIsPlayed(placeB());
    api.thenThePiecesAre(UNCHANGED);
  });

  it('should_answer_move_rejected_when_a_piece_off_the_figure_is_turned', async () => {
    const api = await gameWithA().whenAMoveIsPlayed(new RotateFitPiece(B, Turns.of(1)));

    api.thenItFailsWith('move-rejected');
    await api.whenAMoveIsPlayed(placeB());
    api.thenThePiecesAre(UNCHANGED);
  });

  it('should_answer_move_rejected_when_a_piece_off_the_figure_is_removed', async () => {
    const api = await gameWithA().whenAMoveIsPlayed(new RemoveFitPiece(B));

    api.thenItFailsWith('move-rejected');
    await api.whenAMoveIsPlayed(placeB());
    api.thenThePiecesAre(UNCHANGED);
  });
});
