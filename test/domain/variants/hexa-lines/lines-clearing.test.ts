/** @jest-environment node */
import { Outcome } from '../../../../src/domain/engine/events/outcome';
import { Score } from '../../../../src/domain/shared/score';
import type { GridTopology } from '../../../../src/domain/engine/geometry/grid-topology';
import { GameEnded } from '../../../../src/domain/engine/events/game-events';
import { ComboMultiplierDecorator } from '../../../../src/domain/variants/hexa-lines/combo-multiplier-decorator';
import { LineCount } from '../../../../src/domain/variants/hexa-lines/line-count';
import { LinesScoring } from '../../../../src/domain/variants/hexa-lines/lines-scoring';
import { PlacePiece } from '../../../../src/domain/variants/hexa-lines/place-piece';
import { PiecePlaced } from '../../../../src/domain/variants/hexa-lines/piece-placed';
import { Streak } from '../../../../src/domain/variants/hexa-lines/streak';
import { TrayPosition } from '../../../../src/domain/variants/hexa-lines/tray-position';
import { phaseShownBy } from '../../../support/engine/phase-name';
import { square, squareTopology, type SquareCoord } from '../../../support/engine/square-topology';
import {
  triangle,
  triangleTopology,
  type TriangleCoord,
} from '../../../support/engine/triangle-topology';
import {
  filledKeys,
  linesGame,
  linesState,
  piece,
} from '../../../support/variants/hexa-lines/lines-game';
import { delivered } from '../../../support/engine/value-receiver';
import { playMove } from '../../../support/engine/play-move';

// The rules suite of Hexa Lines (issue 91, APP-NFR-02, APP-NFR-12).
// The combo and the streak follow the proposal on issue 58,
// «Propuesta, pendiente del equipo (cola nocturna, 2026-11-06)».
// The tests play through `GameEngine.tryPlay()`, so the engine calls only the rules contract.

const origin = square(0, 0);
const one = piece(origin);

function keys(cells: readonly SquareCoord[]): string[] {
  return cells.map((c) => delivered(squareTopology.key(c))).sort();
}

describe('Hexa Lines rules', () => {
  // The line of each axis of a triangle topology through (4, 1), on a rhombus of size 4.
  it.each([
    {
      axis: 'row',
      line: [
        [1, 1],
        [2, 1],
        [3, 1],
        [4, 1],
        [5, 1],
        [6, 1],
        [7, 1],
        [8, 1],
      ],
    },
    {
      axis: 'down-right',
      line: [
        [3, 0],
        [4, 0],
        [4, 1],
        [5, 1],
        [5, 2],
        [6, 2],
        [6, 3],
        [7, 3],
      ],
    },
    {
      axis: 'down-left',
      line: [
        [5, 0],
        [4, 0],
        [4, 1],
        [3, 1],
        [3, 2],
        [2, 2],
      ],
    },
  ])(
    'should_clear_the_full_line_on_each_of_the_three_axes_when_the_topology_is_triangular',
    ({ line }) => {
      const cells = line.map(([col = 0, row = 0]) => triangle(col, row));
      const topology: GridTopology<TriangleCoord> = triangleTopology;
      // The piece holds the last cell, and the zero offset leaves it there.
      const { engine } = linesGame(
        linesState(topology, 4, {
          filled: cells.slice(0, -1),
          tray: [piece(...cells.slice(-1)), piece(triangle(0, 0))],
        }),
      );

      playMove(engine, new PlacePiece(TrayPosition.of(0), triangle(0, 0)));

      const state = engine.snapshot();
      expect(filledKeys(state)).toEqual([]);
      expect(state.lastCombo().isNone()).toBe(false);
    },
  );
});

// Edge cases of the walkthrough of PR #107 (issue #120).
describe('Hexa Lines rules edge cases', () => {
  // The largest whole number is a tray index, but no tray piece has that index.
  it.each([2, 3, Number.MAX_SAFE_INTEGER])(
    'should_reject_the_move_and_keep_the_state_when_the_tray_index_is_past_the_tray',
    (index) => {
      const domino = piece(origin, square(1, 0));
      const { engine } = linesGame(
        linesState(squareTopology, 3, { filled: [square(1, 1)], tray: [domino, one] }),
      );

      const turn = engine.tryPlay(new PlacePiece(TrayPosition.of(index), square(0, 0)));

      const state = engine.snapshot();
      expect(turn.wasAccepted()).toBe(false);
      expect(phaseShownBy(engine, new PlacePiece(TrayPosition.of(0), square(0, 0)))).toBe(
        'playing',
      );
      expect(filledKeys(state)).toEqual(keys([square(1, 1)]));
      expect(state.trayPieces()).toEqual([domino, one]);
      expect(engine.takeEvents()).toEqual([]);
    },
  );

  it('should_end_the_game_with_free_cells_when_a_finite_source_leaves_the_tray_empty', () => {
    // The tray takes the next pieces, or fewer when a finite source runs out (PR #107).
    // The game ends when no tray piece fits (REQUIREMENTS.md §1), and an empty tray has none.
    const { engine } = linesGame(linesState(squareTopology, 3, { tray: [one] }));

    const outcome = playMove(engine, new PlacePiece(TrayPosition.of(0), square(1, 1)));

    const state = engine.snapshot();
    expect(outcome).toBe(Outcome.gameOver);
    expect(phaseShownBy(engine, new PlacePiece(TrayPosition.of(0), square(0, 0)))).toBe(
      'game-over',
    );
    expect(state.trayPieces()).toEqual([]);
    expect(filledKeys(state)).toEqual(keys([square(1, 1)]));
    expect(engine.takeEvents()).toEqual([expect.any(PiecePlaced), expect.any(GameEnded)]);
  });

  it('should_count_one_line_and_score_one_line_when_a_full_cell_lies_alone_on_two_axes', () => {
    // Issue #140: the set of its cell keys names a line, without the axis (decision on #134).
    // On a 1 × 1 board the only cell is a line of one cell on the col axis and on the row axis.
    // Both lines hold the same cell, so they are one line.
    const { engine } = linesGame(
      linesState(squareTopology, 1, { tray: [one, one] }),
      new ComboMultiplierDecorator(new LinesScoring<SquareCoord>()),
    );

    playMove(engine, new PlacePiece(TrayPosition.of(0), origin));

    const state = engine.snapshot();
    expect(state.lastCombo()).toEqual(LineCount.of(1));
    expect(state.currentStreak()).toEqual(Streak.of(1));
    expect(filledKeys(state)).toEqual([]);
    // One placed cell and one line with factor 1: 1 + 10.
    expect(state.scoreSoFar()).toEqual(Score.of(11));
  });
});
