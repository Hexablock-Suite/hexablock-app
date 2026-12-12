/** @jest-environment node */
import { square } from '../support/engine/square-topology';
import { LinesMoveMother } from '../support/mothers/move-lines-mother';
import { SquareLinesMovesTestingApi } from '../support/testing-api/moves/lines-moves-testing-api';

// The points of the turn in the answer of `ApplyMove` (#294). The engine gives the points that
// the scoring added in the turn with the result of the turn, so no screen subtracts two scores to
// show the floating «+N». Each case plays through the real engine, with the rules and the scoring
// that `LinesFactory` gives a game.

const { one, row0AndRow3OpenAtColumn0 } = LinesMoveMother;

// A board where a placement on (0, 3) clears a line, and a placement on (0, 0) clears another one.
const twoRowsToClear = () =>
  new SquareLinesMovesTestingApi().givenABoard(4, {
    filled: row0AndRow3OpenAtColumn0(),
    tray: [one(), one(), one()],
  });

describe('ApplyMove gives the points of the turn', () => {
  it('should_give_the_points_of_the_turn_when_the_first_move_scores', async () => {
    const api = await twoRowsToClear().whenAPieceIsPlaced(square(0, 3));

    // 1 + 10 × (1 + 1 - 1).
    api.thenThePointsOfTheTurnAre(11);
  });

  it('should_leave_the_points_of_the_earlier_turns_out_when_a_second_move_scores', async () => {
    const api = await twoRowsToClear()
      .givenAPlacedPiece(square(0, 3))
      .whenAPieceIsPlaced(square(0, 0));

    // 1 + 10 × (1 + 2 - 1). The score of the game is 32, the total of both turns.
    api.thenThePointsOfTheTurnAre(21);
  });
});
