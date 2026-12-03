/** @jest-environment node */
import { HexGeometry } from '../../src/domain/engine/geometry/hex-geometry';
import { hex, type HexCoord } from '../../src/domain/engine/geometry/hex-topology';
import { RegionSize } from '../../src/domain/engine/geometry/region-size';
import { CellNode } from '../../src/domain/engine/geometry/shape-node';
import { Outcome } from '../../src/domain/engine/events/outcome';
import { Score } from '../../src/domain/shared/score';
import { LineCount } from '../../src/domain/variants/hexa-lines/line-count';
import { LinesFactory, LinesSettings } from '../../src/domain/variants/hexa-lines/lines-factory';
import type { LinesState } from '../../src/domain/variants/hexa-lines/lines-state';
import { PlacePiece } from '../../src/domain/variants/hexa-lines/place-piece';
import { TrayPosition } from '../../src/domain/variants/hexa-lines/tray-position';
import { gameUseCases, valueOf } from '../support/application/game-use-cases';
import { RecordingPublisher } from '../support/application/recording-publisher';
import { dataOf } from '../support/engine/game-ended';
import { square, squareTopology, type SquareCoord } from '../support/engine/square-topology';
import { seededRandom } from '../support/engine/step-random';
import { delivered } from '../support/engine/value-receiver';
import { linesClearedDataOf } from '../support/variants/hexa-lines/lines-cleared';
import {
  linesFactory,
  linesGame,
  linesState,
  piece,
  red,
} from '../support/variants/hexa-lines/lines-game';

// The clearing and score rules of Hexa Lines, LIN-09 to LIN-15 of section 12 of
// `docs/REQUIREMENTS.md` (issue #559). Each case plays its moves through `ApplyMove` on the real
// engine, with the rules and the scoring that `LinesFactory` gives a game, as the composition root
// builds them. A `RecordingPublisher` gets the events, and the test reads an event only through
// a receiver double, as a listener of the edge does. The cases start from a chosen board,
// because a match of the factory draws its pieces from a seed.

const hexTopology = new HexGeometry().createTopology();

// A Lines factory on the hexagon. Only its rules and its scoring play: the cases choose the board.
function hexLinesFactory(): LinesFactory<HexCoord> {
  return new LinesFactory(
    new HexGeometry(),
    LinesSettings.of(RegionSize.of(2), [new CellNode(hex(0, 0))], [red]),
    seededRandom(1),
  );
}

// The `ApplyMove` of a Lines game that starts from `initial`, with the scoring of `factory`,
// and the publisher that keeps each event of the game.
function linesMovesOf<TCoord>(factory: LinesFactory<TCoord>, initial: LinesState<TCoord>) {
  const publisher = new RecordingPublisher();
  const { games, applyMove } = gameUseCases(factory, publisher);
  games.replace(linesGame(initial, factory.createScoring()).engine);
  // Places the piece at the tray position `position` with its origin on `at`.
  // A failure fails the test with its error code.
  const place = async (at: TCoord, position = 0) =>
    valueOf(await applyMove.execute({ move: new PlacePiece(TrayPosition.of(position), at) }));
  return { place, publisher };
}

// The keys of the cells of a move result, sorted, so a test compares boards by value.
function hexKeys(cells: readonly HexCoord[]): string[] {
  return cells.map((c) => delivered(hexTopology.key(c))).sort();
}

function occupiedHexKeys(result: { cells: [HexCoord, unknown][] }): string[] {
  return hexKeys(result.cells.map(([c]) => c));
}

// A hexagon of 7 cells: the center and its six neighbors. Through the center, each of the three
// hex axes has one line of 3 cells. The case fills the two ends of the line on `axis`,
// and a piece of one cell on the center fills the line. No other line is full.
function hexLineOf(axis: 'q' | 'r' | 's'): [HexCoord, HexCoord] {
  if (axis === 'q') return [hex(-1, 0), hex(1, 0)];
  if (axis === 'r') return [hex(0, -1), hex(0, 1)];
  return [hex(-1, 1), hex(1, -1)];
}

// Places a piece of one cell on the center of a hexagon with the `filled` cells. It gives what
// the move shows: the lines and the cells of each `LinesCleared` event, the occupied cells after
// the move and the outcome.
async function placeOnTheCenter(filled: readonly HexCoord[]) {
  const { place, publisher } = linesMovesOf(
    hexLinesFactory(),
    linesState(hexTopology, 2, { filled, tray: [piece(hex(0, 0)), piece(hex(0, 0))] }),
  );
  const result = await place(hex(0, 0));
  return {
    cleared: publisher.events.map((event) => {
      const data = linesClearedDataOf<HexCoord>(event);
      return { lines: data.lines, cells: hexKeys(data.cells) };
    }),
    occupied: occupiedHexKeys(result),
    outcome: result.outcome,
  };
}

// The answer of a placement on the center that fills the line of 3 cells with the ends `ends`.
function oneClearedLine([first, last]: [HexCoord, HexCoord]) {
  return {
    cleared: [{ lines: LineCount.of(1), cells: hexKeys([first, hex(0, 0), last]) }],
    occupied: [],
    outcome: Outcome.playing,
  };
}

// A square board of `size` × `size` with the `filled` cells and the `tray`.
function squareGame(
  size: number,
  filled: readonly SquareCoord[],
  tray: ReturnType<typeof piece<SquareCoord>>[],
) {
  return linesMovesOf(linesFactory(), linesState(squareTopology, size, { filled, tray }));
}

const one = () => piece(square(0, 0));

// A 4 × 4 square board. A piece of one cell on (0, 3) fills the row 3, and a piece of one cell
// on (0, 0) fills the row 0. No column is full before or after these placements.
const ROW_0_AND_ROW_3_OPEN_AT_COLUMN_0 = [
  square(1, 0),
  square(2, 0),
  square(3, 0),
  square(1, 3),
  square(2, 3),
  square(3, 3),
];

describe('LIN-09 a full line on any axis clears', () => {
  it('should_clear_the_line_when_a_placement_fills_a_line_on_the_first_hex_axis', async () => {
    expect(await placeOnTheCenter(hexLineOf('q'))).toEqual(oneClearedLine(hexLineOf('q')));
  });

  it('should_clear_the_line_when_a_placement_fills_a_line_on_the_second_hex_axis', async () => {
    expect(await placeOnTheCenter(hexLineOf('r'))).toEqual(oneClearedLine(hexLineOf('r')));
  });

  it('should_clear_the_line_when_a_placement_fills_a_line_on_the_third_hex_axis', async () => {
    expect(await placeOnTheCenter(hexLineOf('s'))).toEqual(oneClearedLine(hexLineOf('s')));
  });

  it('should_keep_the_line_when_one_cell_of_it_stays_empty', async () => {
    // The line of the axis q through the center keeps its cell (1, 0) empty.
    expect(await placeOnTheCenter([hex(-1, 0)])).toEqual({
      cleared: [],
      occupied: hexKeys([hex(-1, 0), hex(0, 0)]),
      outcome: Outcome.playing,
    });
  });
});

describe('LIN-11 each placed cell gives 1 point', () => {
  it('should_give_5_points_when_a_piece_of_5_cells_clears_no_line', async () => {
    // The piece covers 5 cells of the row 0 of a 6 × 6 board, so the row keeps one free cell.
    const five = piece(square(0, 0), square(1, 0), square(2, 0), square(3, 0), square(4, 0));
    const { place, publisher } = squareGame(6, [], [five, one()]);

    const result = await place(square(0, 0));

    expect(publisher.events).toEqual([]);
    expect(result.score).toEqual(Score.of(5));
  });
});

describe('LIN-12 each cleared line adds 10 points', () => {
  it('should_add_10_points_of_line_bonus_when_a_placement_clears_1_line', async () => {
    const { place } = squareGame(3, [square(1, 0), square(2, 0)], [one(), one()]);

    const result = await place(square(0, 0));

    // 1 point for the placed cell and 10 points for the row 0.
    expect(result.score).toEqual(Score.of(11));
  });

  it('should_add_no_bonus_when_a_placement_clears_no_line', async () => {
    const { place, publisher } = squareGame(3, [square(1, 0)], [one(), one()]);

    const result = await place(square(0, 0));

    expect(publisher.events).toEqual([]);
    expect(result.score).toEqual(Score.of(1));
  });
});

describe('LIN-13 the line bonus is multiplied by lines + streak - 1', () => {
  it('should_double_the_bonus_when_a_placement_clears_2_lines_with_a_streak_of_1', async () => {
    // A piece of one cell on (0, 0) fills the row 0 and the column 0.
    const { place } = squareGame(
      3,
      [square(1, 0), square(2, 0), square(0, 1), square(0, 2)],
      [one(), one()],
    );

    const result = await place(square(0, 0));

    // 1 point for the cell, and a bonus of 20 points times 2 + 1 - 1.
    expect(result.score).toEqual(Score.of(41));
  });

  it('should_double_the_bonus_when_a_second_placement_in_a_row_clears_1_line', async () => {
    const { place } = squareGame(4, ROW_0_AND_ROW_3_OPEN_AT_COLUMN_0, [one(), one(), one()]);

    const first = await place(square(0, 3));
    const second = await place(square(0, 0));

    // The first placement: 1 + 10 × (1 + 1 - 1). The second: 1 + 10 × (1 + 2 - 1).
    expect(first.score).toEqual(Score.of(11));
    expect(second.score).toEqual(Score.of(11 + 21));
  });

  it('should_multiply_the_bonus_by_lines_plus_streak_minus_1_when_a_placement_clears_2_lines_in_a_streak_of_2', async () => {
    // The first placement fills the row 3. Then a piece of two cells in the column 0,
    // on (0, 0) and (0, 1), fills the rows 0 and 1. The columns keep free cells.
    const twoInAColumn = piece(square(0, 0), square(0, 1));
    const { place, publisher } = squareGame(
      4,
      [...ROW_0_AND_ROW_3_OPEN_AT_COLUMN_0, square(1, 1), square(2, 1), square(3, 1)],
      [one(), twoInAColumn, one()],
    );

    const first = await place(square(0, 3));
    const second = await place(square(0, 0));

    expect(linesClearedDataOf<SquareCoord>(publisher.events[1]).lines).toEqual(LineCount.of(2));
    // The second placement: 2 points for the cells, and a bonus of 20 points times 2 + 2 - 1.
    expect(first.score).toEqual(Score.of(11));
    expect(second.score).toEqual(Score.of(11 + 2 + 60));
  });
});

describe('LIN-14 the streak grows with each clearing placement and restarts at 0', () => {
  it('should_restart_the_streak_when_a_placement_that_clears_nothing_comes_between_two_that_clear', async () => {
    const { place } = squareGame(4, ROW_0_AND_ROW_3_OPEN_AT_COLUMN_0, [one(), one(), one()]);

    const first = await place(square(0, 3));
    const nothing = await place(square(2, 2));
    const third = await place(square(0, 0));

    // The third placement clears 1 line in a streak of 1 again: 1 + 10 × (1 + 1 - 1).
    expect(first.score).toEqual(Score.of(11));
    expect(nothing.score).toEqual(Score.of(12));
    expect(third.score).toEqual(Score.of(12 + 11));
  });
});

describe('LIN-15 the game ends when no tray piece fits after the clear and the refill', () => {
  // A piece of 3 cells in a row fits on a 3 × 3 board only on a row with no filled cell.
  const three = () => piece(square(0, 0), square(1, 0), square(2, 0));

  it('should_answer_game_over_when_no_piece_of_the_tray_fits_after_the_move', async () => {
    // Each row keeps a filled cell, and the placement on (1, 0) fills no line.
    const { place, publisher } = squareGame(
      3,
      [square(0, 0), square(1, 1), square(2, 2)],
      [one(), three()],
    );

    const result = await place(square(1, 0));

    expect(result.outcome).toBe(Outcome.gameOver);
    expect(publisher.events).toHaveLength(1);
    expect(dataOf(publisher.events[0]).outcome).toBe(Outcome.gameOver);
  });

  it('should_keep_playing_when_only_the_cells_of_the_cleared_line_make_room', async () => {
    // The placement on (0, 0) fills the row 0. The rows 1 and 2 keep a filled cell,
    // so the piece of 3 cells fits only on the cleared row 0.
    const { place, publisher } = squareGame(
      3,
      [square(1, 0), square(2, 0), square(0, 1), square(2, 2)],
      [one(), three()],
    );

    const result = await place(square(0, 0));

    expect(result.outcome).toBe(Outcome.playing);
    expect(publisher.events).toHaveLength(1);
    expect(linesClearedDataOf<SquareCoord>(publisher.events[0]).lines).toEqual(LineCount.of(1));
  });
});

// Issue #496: the end check of a turn asks the board for the offsets that put the first cell of a
// tray piece on each free cell. A piece whose first cell is not its origin moves by an offset that
// differs from the coordinate of that cell. On the hexagon of 19 cells, the blockers leave one run
// of 3 free cells on a row, at the east end of row 0. After a piece of one cell goes on `(-2, 0)`,
// the tray holds two pieces of 3 cells in a row whose first cell is `(1, 0)`, and only that run
// takes them: the game goes on.
describe('Hexa Lines end of the game', () => {
  it('should_keep_playing_when_a_tray_piece_fits_only_with_its_first_cell_off_its_origin', async () => {
    const blockers = [hex(1, -2), hex(1, -1), hex(-1, 0), hex(-1, 1), hex(-1, 2)];
    const run = piece(hex(1, 0), hex(2, 0), hex(3, 0));
    const factory = new LinesFactory(
      new HexGeometry(),
      LinesSettings.of(RegionSize.of(3), [new CellNode(hex(0, 0))], [red]),
      seededRandom(1),
    );
    const { place } = linesMovesOf(
      factory,
      linesState(hexTopology, 3, { filled: blockers, tray: [piece(hex(0, 0)), run, run] }),
    );

    const result = await place(hex(-2, 0));

    expect(result.cells).toHaveLength(blockers.length + 1);
    expect(result.outcome).toBe(Outcome.playing);
  });
});
