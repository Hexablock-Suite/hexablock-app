/** @jest-environment node */
import { GameEngine } from '../../../src/domain/engine/turn/game-engine';
import { GameId } from '../../../src/domain/shared/game-id';
import { Outcome } from '../../../src/domain/engine/events/outcome';
import { Resolution } from '../../../src/domain/engine/turn/resolution';
import { fakeCell } from '../../support/engine/fake-cell';
import {
  emptyState,
  FakeRules,
  OnePointScoring,
  type FakeMove,
  type FakeState,
} from '../../support/engine/fake-game';
import { MATCH_ID } from '../../support/engine/match-id';
import { playMove } from '../../support/engine/play-move';
import { square } from '../../support/engine/square-topology';

// The board walks its axes and its neighborhood only inside its shape (statement §3.3).
// The rules of these games exist only in test/ (APP-NFR-13). They read the board as a variant
// does, so each case enters through `GameEngine.tryPlay()` and reads the photo of the game.

// A move puts its cell on its space and on each free neighbor of that space.
class SpreadRules extends FakeRules {
  protected override apply(state: FakeState, move: FakeMove): FakeState {
    state.board.occupy(move.at, move.cell);
    for (const near of state.board.neighborhood(move.at)) {
      if (state.board.occupantAt(near) === undefined) state.board.occupy(near, move.cell);
    }
    return state;
  }
}

// A move fills each free space of the line through its coordinate, on each axis of the board.
// The rules accept the move only when one of these lines has a free space.
class LineFillRules extends FakeRules {
  protected override isValid(state: FakeState, move: FakeMove): boolean {
    return state.board
      .axes()
      .some((axis) =>
        [...state.board.line(axis, move.at)].some((c) => state.board.occupantAt(c) === undefined),
      );
  }

  protected override apply(state: FakeState, move: FakeMove): FakeState {
    for (const axis of state.board.axes()) {
      for (const c of state.board.line(axis, move.at)) {
        if (state.board.occupantAt(c) === undefined) state.board.occupy(c, move.cell);
      }
    }
    return state;
  }
}

// A started game of `rules` on an empty board of size × size cells.
function gameOf(rules: FakeRules, size: number) {
  const engine = new GameEngine(MATCH_ID, GameId.of('fake-game'), rules, new OnePointScoring());
  engine.start(emptyState(size));
  return engine;
}

describe('walks of the board inside its shape', () => {
  it('should_spread_the_cell_only_to_the_neighbors_inside_the_board_when_a_move_reads_the_neighborhood_of_a_corner', () => {
    const engine = gameOf(new SpreadRules(), 3);

    const outcome = playMove(engine, { at: square(0, 0), cell: fakeCell(4) });

    expect(outcome).toBe(Outcome.playing);
    expect(engine.snapshot().boardCopy().occupiedCells()).toEqual([
      [square(0, 0), fakeCell(4)],
      [square(1, 0), fakeCell(4)],
      [square(0, 1), fakeCell(4)],
    ]);
  });

  it('should_reject_the_move_and_keep_the_board_empty_when_a_move_reads_a_line_that_starts_outside_the_board', () => {
    const engine = gameOf(new LineFillRules(), 2);

    // The coordinate lies one step past the end of the first row.
    const turn = engine.tryPlay({ at: square(2, 0), cell: fakeCell(4) });

    expect(turn.equals(Resolution.rejected())).toBe(true);
    expect(engine.snapshot().boardCopy().occupiedCells()).toEqual([]);
    expect(engine.takeEvents()).toEqual([]);
  });
});
