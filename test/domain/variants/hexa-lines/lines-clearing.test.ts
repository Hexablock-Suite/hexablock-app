/** @jest-environment node */
import { Outcome } from '../../../../src/domain/engine/events/outcome';
import { Score } from '../../../../src/domain/shared/score';
import type { GridTopology } from '../../../../src/domain/engine/geometry/grid-topology';
import { GameEnded } from '../../../../src/domain/engine/events/game-events';
import { seededDraw } from '../../../support/engine/step-random';
import { SeededPieceSource } from '../../../../src/domain/engine/random/piece-source';
import { Seed } from '../../../../src/domain/engine/random/seed';
import { ComboMultiplierDecorator } from '../../../../src/domain/variants/hexa-lines/combo-multiplier-decorator';
import { LineCount } from '../../../../src/domain/variants/hexa-lines/line-count';
import { LinesRules } from '../../../../src/domain/variants/hexa-lines/lines-rules';
import { LinesScoring } from '../../../../src/domain/variants/hexa-lines/lines-scoring';
import {
  LinesState,
  type LinesSnapshot,
} from '../../../../src/domain/variants/hexa-lines/lines-state';
import { PlacePiece } from '../../../../src/domain/variants/hexa-lines/place-piece';
import { PiecePlaced } from '../../../../src/domain/variants/hexa-lines/piece-placed';
import { Streak } from '../../../../src/domain/variants/hexa-lines/streak';
import { TrayPosition } from '../../../../src/domain/variants/hexa-lines/tray-position';
import { phaseShownBy } from '../../../support/engine/phase-name';
import {
  square,
  squareTopology,
  SquareAxis,
  type SquareCoord,
} from '../../../support/engine/square-topology';
import {
  triangle,
  triangleTopology,
  TriangleAxis,
  type TriangleCoord,
} from '../../../support/engine/triangle-topology';
import {
  filledKeys,
  linesFactory,
  linesGame,
  linesState,
  piece,
} from '../../../support/variants/hexa-lines/lines-game';
import { MATCH_ID } from '../../../support/engine/match-id';
import { BOARD_ID, STATE_ID } from '../../../support/engine/entity-ids';
import { accepts, boardLike, firstValidMove } from '../../../support/engine/variant-game';
import { SquareGeometry } from '../../../../src/domain/engine/geometry/square-geometry';
import type { IScoringPolicy } from '../../../../src/domain/engine/turn/scoring-policy';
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
  it('should_put_the_piece_on_the_board_and_take_it_from_the_tray_when_the_piece_fits', () => {
    const domino = piece(origin, square(1, 0));
    const { engine } = linesGame(linesState(squareTopology, 4, { tray: [domino, one] }));

    const outcome = playMove(engine, new PlacePiece(TrayPosition.of(0), square(1, 2)));

    const state = engine.snapshot();
    expect(outcome).toBe(Outcome.playing);
    expect(filledKeys(state)).toEqual(keys([square(1, 2), square(2, 2)]));
    expect(state.trayPieces()).toEqual([one]);
    expect(state.currentStreak()).toEqual(Streak.of(0));
    expect(state.lastCombo()).toEqual(LineCount.of(0));
  });

  it('should_draw_a_tray_of_three_pieces_from_the_source_when_the_last_tray_piece_is_placed', () => {
    const [a, b, c, d] = [square(1, 0), square(0, 1), square(1, 1), square(2, 0)].map((x) =>
      piece(origin, x),
    );
    const { engine } = linesGame(
      linesState(squareTopology, 4, { tray: [one], source: [a!, b!, c!, d!] }),
    );

    playMove(engine, new PlacePiece(TrayPosition.of(0), square(3, 3)));

    const state = engine.snapshot();
    expect(state.trayPieces()).toEqual([a, b, c]);
    expect(state.pieceSource().nextPiece()).toBe(d);
  });

  // An overlap, a cell outside the board, and a tray index past the tray.
  // A tray index that is negative or not whole builds no move (issue #205).
  it.each([
    new PlacePiece(TrayPosition.of(0), square(1, 1)),
    new PlacePiece(TrayPosition.of(0), square(2, 1)),
    new PlacePiece(TrayPosition.of(2), square(0, 0)),
  ])(
    'should_reject_the_move_and_keep_the_state_when_the_piece_does_not_fit_or_names_no_tray_piece',
    (move) => {
      const domino = piece(origin, square(1, 0));
      const { engine } = linesGame(
        linesState(squareTopology, 3, { filled: [square(1, 1)], tray: [domino, one] }),
      );

      const outcome = playMove(engine, move);

      const state = engine.snapshot();
      expect(outcome).toBe(Outcome.playing);
      expect(phaseShownBy(engine, move)).toBe('playing');
      expect(filledKeys(state)).toEqual(keys([square(1, 1)]));
      expect(state.trayPieces()).toEqual([domino, one]);
    },
  );

  // The two axes of a square topology.
  it.each([SquareAxis.col, SquareAxis.row])(
    'should_clear_the_full_line_when_a_placement_fills_a_line_on_each_axis_of_a_square_topology',
    (axis) => {
      const probe = linesState(squareTopology, 3, { tray: [] });
      const line = [...probe.snapshot().boardCopy().line(axis, square(1, 1))];
      const last = line[line.length - 1]!;
      const { engine } = linesGame(
        linesState(squareTopology, 3, { filled: line.slice(0, -1), tray: [one, one] }),
      );

      playMove(engine, new PlacePiece(TrayPosition.of(0), last));

      const state = engine.snapshot();
      expect(line).toHaveLength(3);
      expect(filledKeys(state)).toEqual([]);
      expect(state.lastCombo()).toEqual(LineCount.of(1));
      expect(state.currentStreak()).toEqual(Streak.of(1));
    },
  );

  // The three axes of a triangle topology.
  it.each([TriangleAxis.row, TriangleAxis.downRight, TriangleAxis.downLeft])(
    'should_clear_the_full_line_on_each_of_the_three_axes_when_the_topology_is_triangular',
    (axis) => {
      const topology: GridTopology<TriangleCoord> = triangleTopology;
      const probe = linesState(topology, 4, { tray: [] });
      const line = [...probe.snapshot().boardCopy().line(axis, triangle(4, 1))];
      const last = line[line.length - 1]!;
      // The piece holds the last cell, and the zero offset leaves it there.
      const { engine } = linesGame(
        linesState(topology, 4, {
          filled: line.slice(0, -1),
          tray: [piece(last), piece(triangle(0, 0))],
        }),
      );

      playMove(engine, new PlacePiece(TrayPosition.of(0), triangle(0, 0)));

      const state = engine.snapshot();
      expect(line.length).toBeGreaterThanOrEqual(3);
      expect(line.filter((c) => state.boardCopy().occupantAt(c) !== undefined)).toEqual([]);
      expect(state.lastCombo().isNone()).toBe(false);
    },
  );

  it('should_count_two_lines_and_clear_the_shared_cell_once_when_one_placement_fills_lines_on_two_axes', () => {
    const { engine } = linesGame(
      linesState(squareTopology, 3, {
        filled: [square(1, 0), square(2, 0), square(0, 1), square(0, 2), square(2, 2)],
        tray: [one, one],
      }),
    );

    const outcome = playMove(engine, new PlacePiece(TrayPosition.of(0), origin));

    const state = engine.snapshot();
    expect(outcome).toBe(Outcome.playing);
    expect(state.lastCombo()).toEqual(LineCount.of(2));
    expect(filledKeys(state)).toEqual(keys([square(2, 2)]));
  });

  it('should_count_the_streak_and_reset_it_when_a_placement_clears_no_line', () => {
    const { engine } = linesGame(
      linesState(squareTopology, 3, {
        filled: [square(1, 0), square(2, 0), square(1, 1), square(2, 1)],
        tray: [one, one, one],
        source: [one, one, one],
      }),
    );

    playMove(engine, new PlacePiece(TrayPosition.of(0), square(0, 0)));
    const first = engine.snapshot();
    playMove(engine, new PlacePiece(TrayPosition.of(0), square(0, 1)));
    const second = engine.snapshot();
    playMove(engine, new PlacePiece(TrayPosition.of(0), square(2, 2)));
    const third = engine.snapshot();

    expect([first.currentStreak(), first.lastCombo()]).toEqual([Streak.of(1), LineCount.of(1)]);
    expect([second.currentStreak(), second.lastCombo()]).toEqual([Streak.of(2), LineCount.of(1)]);
    expect([third.currentStreak(), third.lastCombo()]).toEqual([Streak.of(0), LineCount.of(0)]);
  });

  it('should_leave_the_cleared_cells_empty_and_keep_every_other_cell_in_place_when_a_line_clears', () => {
    const { engine } = linesGame(
      linesState(squareTopology, 3, {
        filled: [square(0, 1), square(1, 1), square(0, 0), square(1, 2)],
        tray: [one, one],
      }),
    );

    playMove(engine, new PlacePiece(TrayPosition.of(0), square(2, 1)));

    // With gravity, (0, 0) would fall into the cleared row.
    expect(filledKeys(engine.snapshot())).toEqual(keys([square(0, 0), square(1, 2)]));
  });

  it('should_end_the_game_when_no_tray_piece_fits_after_the_placement', () => {
    const long = piece(origin, square(1, 0), square(2, 0), square(3, 0));
    const { engine } = linesGame(linesState(squareTopology, 3, { tray: [one, long] }));

    const outcome = playMove(engine, new PlacePiece(TrayPosition.of(0), square(1, 1)));

    expect(outcome).toBe(Outcome.gameOver);
    expect(phaseShownBy(engine, new PlacePiece(TrayPosition.of(0), square(0, 0)))).toBe(
      'game-over',
    );
    expect(engine.takeEvents()).toEqual([expect.any(PiecePlaced), expect.any(GameEnded)]);
  });

  it('should_keep_playing_when_a_tray_piece_still_fits_after_the_placement', () => {
    const { engine } = linesGame(linesState(squareTopology, 3, { tray: [one, one] }));

    const outcome = playMove(engine, new PlacePiece(TrayPosition.of(0), square(1, 1)));

    expect(outcome).toBe(Outcome.playing);
    expect(engine.takeEvents()).toEqual([expect.any(PiecePlaced)]);
  });

  it('should_keep_an_earlier_snapshot_when_a_later_move_changes_the_game', () => {
    const { engine } = linesGame(
      linesState(squareTopology, 3, { tray: [one], source: [one, one, one] }),
    );
    const before = engine.snapshot();

    playMove(engine, new PlacePiece(TrayPosition.of(0), square(1, 1)));

    expect(filledKeys(before)).toEqual([]);
    expect(before.trayPieces()).toEqual([one]);
    expect(before.pieceSource().hasNext()).toBe(true);
    expect(engine.snapshot().pieceSource().hasNext()).toBe(false);
  });
});

// Edge cases of the walkthrough of PR #107 (issue #120).
describe('Hexa Lines rules edge cases', () => {
  const domino = piece(origin, square(1, 0));

  // Plays the move on a new 3 × 3 game and reports what an observer sees.
  function playOnce(move: PlacePiece<SquareCoord>) {
    const initial = linesState(squareTopology, 3, { filled: [square(1, 1)], tray: [domino, one] });
    const { engine } = linesGame(initial);

    const outcome = playMove(engine, move);

    const state = engine.snapshot();
    return {
      valid: accepts(new LinesRules<SquareCoord>(), initial, move),
      outcome,
      phase: phaseShownBy(engine, move),
      filled: filledKeys(state),
      tray: state.trayPieces(),
      events: engine.takeEvents(),
    };
  }

  // A rejected move keeps the board, the tray and the phase, and records no event.
  const rejected = {
    valid: false,
    outcome: Outcome.playing,
    phase: 'playing',
    filled: keys([square(1, 1)]),
    tray: [domino, one],
    events: [],
  };

  // The largest whole number is a tray index, but no tray piece has that index.
  it.each([2, 3, Number.MAX_SAFE_INTEGER])(
    'should_reject_the_move_and_keep_the_state_when_the_tray_index_is_past_the_tray',
    (index) => {
      expect(playOnce(new PlacePiece(TrayPosition.of(index), square(0, 0)))).toEqual(rejected);
    },
  );

  it('should_place_the_first_tray_piece_when_the_tray_index_is_negative_zero', () => {
    // The engine reads a negative zero as 0 (classes.md, issue #86: `of()` stores -0 as 0).
    const { engine } = linesGame(linesState(squareTopology, 4, { tray: [domino, one] }));

    const outcome = playMove(engine, new PlacePiece(TrayPosition.of(-0), square(1, 2)));

    const state = engine.snapshot();
    expect(outcome).toBe(Outcome.playing);
    expect(filledKeys(state)).toEqual(keys([square(1, 2), square(2, 2)]));
    expect(state.trayPieces()).toEqual([one]);
  });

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

  // A game whose piece source throws on the draw after the last tray piece.
  function gameWithAFailingSource() {
    const base = linesState(squareTopology, 3, { tray: [one] });
    const failingSource = new SeededPieceSource<typeof one>(Seed.of(1), () => {
      throw new Error('The source failed.');
    });
    return linesGame(
      new LinesState(
        STATE_ID,
        MATCH_ID,
        boardLike(base.snapshot().boardCopy(), new SquareGeometry(), MATCH_ID),
        base.snapshot().trayPieces(),
        failingSource,
      ),
    );
  }

  // A game whose topology throws when it moves a piece to the cell (2, 2).
  function gameWithAFailingTopology() {
    const failingTopology: GridTopology<SquareCoord, SquareAxis> = {
      ...squareTopology,
      translate: (c, offset) => {
        if (offset.equals(square(2, 2))) throw new Error('The topology failed.');
        return squareTopology.translate(c, offset);
      },
    };
    return linesGame(linesState(failingTopology, 3, { tray: [one, one] }));
  }

  // The rollback covers the whole state and the phase (classes.md decision 21).
  it.each([
    [gameWithAFailingSource, 'The source failed.'],
    [gameWithAFailingTopology, 'The topology failed.'],
  ] as const)(
    'should_throw_and_keep_the_game_when_the_source_or_the_topology_throws_during_a_move',
    (game, error) => {
      const { engine } = game();
      const tray = engine.snapshot().trayPieces();

      expect(() => playMove(engine, new PlacePiece(TrayPosition.of(0), square(2, 2)))).toThrow(
        error,
      );

      const state = engine.snapshot();
      expect(phaseShownBy(engine, new PlacePiece(TrayPosition.of(0), square(0, 0)))).toBe(
        'playing',
      );
      expect(filledKeys(state)).toEqual([]);
      expect(state.trayPieces()).toEqual(tray);
      expect(state.currentStreak()).toEqual(Streak.of(0));
      expect(engine.takeEvents()).toEqual([]);
    },
  );

  it('should_count_one_line_and_score_one_line_when_the_topology_walks_the_line_from_its_other_end', () => {
    // Gap G107.6 (issue #134). `GridTopology.line()` promises the cells in order, not the start end.
    // This square double walks a line from its far end when the cell has an odd index on the axis.
    const reversing: GridTopology<SquareCoord, SquareAxis> = {
      ...squareTopology,
      *line(axis, through, contains) {
        const cells = [...squareTopology.line(axis, through, contains)];
        // The line starts at the edge of the board, so the place of `through` is its index.
        const index = cells.findIndex((c) => c.equals(through));
        yield* index % 2 === 0 ? cells : cells.reverse();
      },
    };
    const probe = linesState(reversing, 3, { tray: [] });
    const { engine } = linesGame(
      linesState(reversing, 3, { filled: [square(1, 0), square(2, 0)], tray: [one, one] }),
      new ComboMultiplierDecorator(new LinesScoring<SquareCoord>()),
    );

    playMove(engine, new PlacePiece(TrayPosition.of(0), origin));

    const state = engine.snapshot();
    expect(keys([...probe.snapshot().boardCopy().line(SquareAxis.col, square(1, 0))])).toEqual(
      keys([...probe.snapshot().boardCopy().line(SquareAxis.col, origin)]),
    );
    expect(
      probe.snapshot().boardCopy().line(SquareAxis.col, square(1, 0))[Symbol.iterator]().next()
        .value,
    ).toEqual(square(2, 0));
    expect(state.lastCombo()).toEqual(LineCount.of(1));
    expect(state.currentStreak()).toEqual(Streak.of(1));
    expect(filledKeys(state)).toEqual([]);
    // One placed cell and one line with factor 1: 1 + 10.
    expect(state.scoreSoFar()).toEqual(Score.of(11));
  });

  it('should_count_one_line_and_score_one_line_when_a_full_cell_lies_alone_on_two_axes', () => {
    // Issue #140: the set of its cell keys names a line, without the axis (decision on #134).
    // On a 1 × 1 board the only cell is a line of one cell on the col axis and on the row axis.
    // Both lines hold the same cell, so they are one line.
    const probe = linesState(squareTopology, 1, { tray: [] });
    const { engine } = linesGame(
      linesState(squareTopology, 1, { tray: [one, one] }),
      new ComboMultiplierDecorator(new LinesScoring<SquareCoord>()),
    );

    playMove(engine, new PlacePiece(TrayPosition.of(0), origin));

    const state = engine.snapshot();
    expect(
      squareTopology
        .axes()
        .map((axis) => keys([...probe.snapshot().boardCopy().line(axis, origin)])),
    ).toEqual([keys([origin]), keys([origin])]);
    expect(state.lastCombo()).toEqual(LineCount.of(1));
    expect(state.currentStreak()).toEqual(Streak.of(1));
    expect(filledKeys(state)).toEqual([]);
    // One placed cell and one line with factor 1: 1 + 10.
    expect(state.scoreSoFar()).toEqual(Score.of(11));
  });
});

// R7: the engine plays a turn on a copy of its state. The Lines state changes in place,
// so a turn that throws after the placement changed the copy leaves the state of the game.
describe('LinesRules atomic turn', () => {
  it('should_keep_the_snapshot_when_the_turn_throws_after_the_piece_changed_the_state', () => {
    const failing: IScoringPolicy<LinesState<SquareCoord>> = {
      score: () => {
        throw new Error('The scoring fails.');
      },
    };
    const start = linesFactory().createInitialState(MATCH_ID, STATE_ID, BOARD_ID, seededDraw(5));
    const { engine } = linesGame(start, failing);
    const facts = (state: LinesSnapshot<SquareCoord>) => ({
      cells: state.boardCopy().occupiedCells(),
      tray: [...state.trayPieces()],
      nextPiece: state.pieceSource().nextPiece(),
      counts: [state.currentStreak(), state.lastCombo(), state.lastPlacedCells()],
      score: state.scoreSoFar(),
    });
    const before = facts(engine.snapshot());

    expect(() => playMove(engine, firstValidMove(new LinesRules<SquareCoord>(), start))).toThrow(
      'The scoring fails.',
    );
    expect(facts(engine.snapshot())).toEqual(before);
  });
});
