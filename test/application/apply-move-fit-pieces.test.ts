/** @jest-environment node */
import type { MoveResult } from '../../src/application/game/move-result';
import { HexGeometry } from '../../src/domain/engine/geometry/hex-geometry';
import { Turns } from '../../src/domain/engine/geometry/turns';
import { LevelId } from '../../src/domain/progress/level-id';
import { GameId } from '../../src/domain/shared/game-id';
import {
  PlaceFitPiece,
  RemoveFitPiece,
  RotateFitPiece,
} from '../../src/domain/variants/hexa-fit/fit-move';
import type { FitView } from '../../src/domain/variants/hexa-fit/fit-state';
import { PieceId } from '../../src/domain/variants/hexa-fit/piece-id';
import { CompositionRoot } from '../../src/infrastructure/composition-root';
import { errorOf, valueOf } from '../support/application/game-use-cases';
import { RecordingLogger } from '../support/application/recording-logger';
import { ManualClock } from '../support/engine/manual-clock';
import { delivered } from '../support/engine/value-receiver';
import { fitViewData } from '../support/variants/view-data';

// Issue #579, case R3: `ApplyMove` refuses a Fit move that the pieces of the level do not allow
// (FIT-03, FIT-07, FIT-10). The game is the bundled level `fit-01` on the hexagon, started through
// the composition root. Its pieces are `a` (3 cells), `b` (2 cells) and `c` (1 cell), and its
// witness places `a` at (0, 0) and `b`, turned by one step, at (2, 0).
// A refused move changes nothing: the next witness move then gives a game with two placed pieces
// and two counted moves.

const FIT = GameId.of('hexa-fit');
const geometry = new HexGeometry();
const A = PieceId.of('a');
const B = PieceId.of('b');

const placeA = () => new PlaceFitPiece(A, Turns.of(0), geometry.createCoord([0, 0]));
const placeB = () => new PlaceFitPiece(B, Turns.of(1), geometry.createCoord([2, 0]));

// The use cases of a new game of `fit-01` in which the witness placed `a`.
async function gameWithA() {
  const root = new CompositionRoot({ clock: new ManualClock(), logger: new RecordingLogger() });
  const { startGame, applyMove } = root.gameUseCases(FIT);
  valueOf(await startGame.execute({ levelId: LevelId.of('fit-01') }));
  valueOf(await applyMove.execute({ move: placeA() }));
  return { applyMove };
}

// The placed pieces, the move count and the count of filled cells of an answer.
function stateOf(result: MoveResult<unknown, unknown>) {
  const { placed, moves } = fitViewData(result.payload as FitView<unknown>);
  return {
    placed: placed.map((id) => delivered(id)),
    moves: delivered(moves),
    filled: result.cells.length,
  };
}

// Plays `move`, then the next witness move, and gives the error of the first move and the state
// after the second move.
async function refusedThenNext(move: unknown) {
  const { applyMove } = await gameWithA();
  const error = errorOf(await applyMove.execute({ move }));
  const next = valueOf(await applyMove.execute({ move: placeB() }));
  return { code: error.code, after: stateOf(next) };
}

// `a` and `b` lie on the figure after two counted moves, and they fill 5 cells.
const UNCHANGED = { placed: ['a', 'b'], moves: 2, filled: 5 };

describe('ApplyMove of Hexa Fit with a piece that the level does not allow', () => {
  // `a` at (1, 0) lies on its own cells and on free cells, so only its placement refuses it.
  it('should_answer_move_rejected_when_a_placed_piece_is_placed_again', async () => {
    const answer = await refusedThenNext(
      new PlaceFitPiece(A, Turns.of(0), geometry.createCoord([1, 0])),
    );

    expect(answer).toEqual({ code: 'move-rejected', after: UNCHANGED });
  });

  it('should_answer_move_rejected_when_a_piece_that_the_level_does_not_have_is_placed', async () => {
    const answer = await refusedThenNext(
      new PlaceFitPiece(PieceId.of('z'), Turns.of(0), geometry.createCoord([2, 1])),
    );

    expect(answer).toEqual({ code: 'move-rejected', after: UNCHANGED });
  });

  it('should_answer_move_rejected_when_a_piece_off_the_figure_is_turned', async () => {
    const answer = await refusedThenNext(new RotateFitPiece(B, Turns.of(1)));

    expect(answer).toEqual({ code: 'move-rejected', after: UNCHANGED });
  });

  it('should_answer_move_rejected_when_a_piece_off_the_figure_is_removed', async () => {
    const answer = await refusedThenNext(new RemoveFitPiece(B));

    expect(answer).toEqual({ code: 'move-rejected', after: UNCHANGED });
  });
});
