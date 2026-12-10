/** @jest-environment node */
import { Outcome } from '../../../../src/domain/engine/events/outcome';
import { Score } from '../../../../src/domain/shared/score';
import { Board } from '../../../../src/domain/engine/board/board';
import { GameEngine } from '../../../../src/domain/engine/turn/game-engine';
import { GameId } from '../../../../src/domain/shared/game-id';
import { Piece } from '../../../../src/domain/engine/board/piece';
import { FixedListPieceSource } from '../../../../src/domain/engine/random/piece-source';
import { RegionSize } from '../../../../src/domain/engine/geometry/region-size';
import { CellNode, ShapeGroup } from '../../../../src/domain/engine/geometry/shape-node';
import { Turns } from '../../../../src/domain/engine/geometry/turns';
import { PlaceFitPiece, type FitMove } from '../../../../src/domain/variants/hexa-fit/fit-move';
import { FitRules } from '../../../../src/domain/variants/hexa-fit/fit-rules';
import {
  FIT_POINTS_PER_TURN,
  FitScoring,
} from '../../../../src/domain/variants/hexa-fit/fit-scoring';
import { FitState } from '../../../../src/domain/variants/hexa-fit/fit-state';
import { PieceId } from '../../../../src/domain/variants/hexa-fit/piece-id';
import { square, squareTopology, type SquareCoord } from '../../../support/engine/square-topology';
import { MATCH_ID } from '../../../support/engine/match-id';
import { BOARD_ID, STATE_ID } from '../../../support/engine/entity-ids';
import { playMove } from '../../../support/engine/play-move';

// The Fit scoring of issue #98. It codes the accepted rule of issue #59 (D22):
// no points per turn. The use case tests of `SaveProgress` check the stars of a won level.
// The rules count the moves (issue #60), and their suite tests the count.

const A = PieceId.of('a');
const B = PieceId.of('b');
const NO_TURN = Turns.of(0);

// A 2 × 2 square figure and two horizontal dominoes: they cover it exactly.
function dominoLevel(): FitState<SquareCoord> {
  const domino = [square(0, 0), square(1, 0)];
  const piece = (id: PieceId) => new Piece(new ShapeGroup(domino.map((c) => new CellNode(c))), id);
  return FitState.start(
    STATE_ID,
    MATCH_ID,
    new Board<PieceId, SquareCoord>(
      BOARD_ID,
      squareTopology.region(RegionSize.of(2)),
      squareTopology,
    ),
    new FixedListPieceSource([piece(A), piece(B)]),
  );
}

describe('Hexa Fit scoring', () => {
  it('should_score_no_points_when_the_turns_win_the_level', () => {
    const engine = new GameEngine<
      PieceId,
      SquareCoord,
      FitMove<SquareCoord>,
      FitState<SquareCoord>
    >(MATCH_ID, GameId.of('hexa-fit'), new FitRules<SquareCoord>(), new FitScoring<SquareCoord>());
    engine.start(dominoLevel());

    playMove(engine, new PlaceFitPiece(A, NO_TURN, square(0, 0)));
    const outcome = playMove(engine, new PlaceFitPiece(B, NO_TURN, square(0, 1)));

    expect(outcome).toBe(Outcome.victory);
    expect(FIT_POINTS_PER_TURN.equals(Score.of(0))).toBe(true);
    expect(engine.snapshot().scoreSoFar()).toEqual(Score.of(0));
  });
});
