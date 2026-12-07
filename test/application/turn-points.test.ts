/** @jest-environment node */
import { Score } from '../../src/domain/shared/score';
import { square } from '../support/engine/square-topology';
import { LinesMoveMother } from '../support/mothers/move-lines-mother';
import { SquareLinesMovesTestingApi } from '../support/testing-api/moves/lines-moves-testing-api';

// The points of the turn in the answer of `ApplyMove` (#294). The engine gives the points that
// the scoring added in the turn with the result of the turn, so no screen subtracts two scores to
// show the floating «+N». Each case plays through the real engine, with the rules and the scoring
// that `LinesFactory` gives a game.

const { one, row0AndRow3OpenAtColumn0 } = LinesMoveMother;

describe('ApplyMove gives the points of the turn', () => {
  it('should_give_the_points_of_the_turn_when_apply_move_accepts_a_scoring_move', async () => {
    const api = new SquareLinesMovesTestingApi().givenABoard(4, {
      filled: row0AndRow3OpenAtColumn0(),
      tray: [one(), one(), one()],
    });

    await api.whenAPieceIsPlaced(square(0, 3));
    await api.whenAPieceIsPlaced(square(0, 0));

    // The first placement: 1 + 10 × (1 + 1 - 1). The second: 1 + 10 × (1 + 2 - 1), while the
    // score of its answer is the total of both.
    api
      .thenThePointsOfTheTurnAre(Score.of(11), Score.of(21))
      .thenTheScoresAre(Score.of(11), Score.of(32));
  });
});
