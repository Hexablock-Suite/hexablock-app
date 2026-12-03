/** @jest-environment node */
import type { MoveResult } from '../../src/application/game/move-result';
import { Outcome } from '../../src/domain/engine/events/outcome';
import { Score } from '../../src/domain/shared/score';
import { ClearedStacks } from '../../src/domain/variants/hexa-sort/cleared-stacks';
import type { ColorStack } from '../../src/domain/variants/hexa-sort/color-stack';
import type { SortView } from '../../src/domain/variants/hexa-sort/sort-state';
import { TileCount } from '../../src/domain/variants/hexa-sort/tile-count';
import { gameUseCases, valueOf } from '../support/application/game-use-cases';
import { RecordingPublisher } from '../support/application/recording-publisher';
import { dataOf } from '../support/engine/game-ended';
import { square, squareTopology, type SquareCoord } from '../support/engine/square-topology';
import { delivered } from '../support/engine/value-receiver';
import {
  names,
  placeFrom,
  row,
  sortFactory,
  sortGame,
  sortState,
  stack,
  tiles,
} from '../support/variants/hexa-sort/sort-game';
import { stackClearedDataOf } from '../support/variants/hexa-sort/stack-cleared';
import { sortViewData } from '../support/variants/view-data';

// The transfer, cascade, goal, score and end rules of Hexa Sort, SOR-08 to SOR-16, SOR-18 and
// SOR-22 of section 12 of `docs/REQUIREMENTS.md` (issues #561 and #524). Each case plays
// its moves through `ApplyMove` on the real engine, with the rules of Hexa Sort and the scoring
// that `SortFactory` gives a game. A `RecordingPublisher` gets the events, and the test reads an
// event only through a receiver double, as a listener of the edge does. The cases start from
// a chosen board of one row of square cells, because a bundled level draws its stacks from a seed.
// The cells of a row are (0, 0), (1, 0) and so on, so each cell has at most two neighbors.
// A stack of 10 tiles of one color on top clears.

type SortResult = MoveResult<ColorStack, SquareCoord, unknown>;

// The `ApplyMove` of a Sort game on a row of `length` cells. `content` gives the stack of
// each filled column, the tray offers `offered` from a fixed list, and the level needs
// `goalsNeeded` cleared stacks. `place` puts the stack of the tray slot `slot` on the column
// `col`. A failure fails the test with its error code.
function sortRow(
  length: number,
  content: readonly [number, ColorStack][],
  offered: readonly ColorStack[],
  goalsNeeded = 5,
) {
  const factory = sortFactory();
  const publisher = new RecordingPublisher();
  const { games, applyMove } = gameUseCases(factory, publisher);
  const board = row(
    length,
    content.map(([col, cell]): [SquareCoord, ColorStack] => [square(col, 0), cell]),
  );
  games.replace(sortGame(sortState({ board, offered, goalsNeeded }), factory.createScoring()));
  const place = async (slot: number, col: number) =>
    valueOf(await applyMove.execute({ move: placeFrom(slot, col) }));
  return { place, publisher };
}

// The color names of each column of a row of `length` cells after a move, from the bottom to
// the top. A cell with no stack, or with an empty stack, gives `[]`.
function rowOf(result: SortResult, length: number): string[][] {
  const at = (col: number) =>
    result.cells.find(([c]) => squareTopology.key(c).equals(squareTopology.key(square(col, 0))));
  return Array.from({ length }, (_, col) => names(at(col)?.[1]));
}

// The count of cleared stacks that the Sort view of a move result delivers.
function goalsDone(result: SortResult): ClearedStacks {
  return sortViewData(result.payload as SortView).goalsDone;
}

// The cell key and the height of each `StackCleared` event that the publisher got.
function clearedStacks(publisher: RecordingPublisher) {
  return publisher.events.map((event) => {
    const data = stackClearedDataOf<SquareCoord>(event);
    return { at: delivered(squareTopology.key(data.at)), height: data.height };
  });
}

const red = (count: number) => tiles('red', count);
const blue = (count: number) => tiles('blue', count);

// A row of 3 cells where one placement clears two stacks. The placed stack gives its 4 red
// tiles to the 6 red tiles of (0, 0), so that stack clears with 10 tiles. Then its blue tile
// goes to the 9 blue tiles of (2, 0), so that stack clears with 11 tiles, its green tile included.
function twoClearsInOneTurn() {
  return sortRow(
    3,
    [
      [0, stack(...red(6))],
      [2, stack('green', ...blue(9))],
    ],
    [stack('blue', ...red(4)), stack('yellow')],
  );
}

describe('SOR-08 the whole top run of the shared color moves', () => {
  it('should_move_the_whole_top_run_when_the_placed_stack_gives_its_color_to_a_neighbor', async () => {
    const { place } = sortRow(
      3,
      [[0, stack('blue', ...red(3))]],
      [stack('green', ...red(2)), stack('yellow')],
    );

    const result = await place(0, 1);

    expect(rowOf(result, 3)).toEqual([['blue', ...red(5)], ['green'], []]);
  });

  it('should_move_the_whole_top_run_into_the_placed_stack_when_the_placed_stack_has_the_longer_run', async () => {
    const { place } = sortRow(
      3,
      [[0, stack('blue', ...red(2))]],
      [stack('green', ...red(3)), stack('yellow')],
    );

    const result = await place(0, 1);

    expect(rowOf(result, 3)).toEqual([['blue'], ['green', ...red(5)], []]);
  });

  it('should_resolve_each_neighbor_when_the_placed_stack_touches_two_stacks_of_its_color', async () => {
    const { place } = sortRow(
      3,
      [
        [0, stack('blue', ...red(2))],
        [2, stack('yellow', ...red(2))],
      ],
      [stack('green', ...red(3)), stack('blue')],
    );

    const result = await place(0, 1);

    expect(rowOf(result, 3)).toEqual([['blue'], ['green', ...red(7)], ['yellow']]);
  });
});

describe('SOR-09 the transfer goes to the stack with the longer top run', () => {
  it('should_move_the_run_to_the_stack_with_the_longer_run_when_two_neighbors_share_the_top_color', async () => {
    // The placed stack on (0, 0) has the first coordinate key, so only the longer run of (1, 0)
    // makes (1, 0) the receiver.
    const { place } = sortRow(
      3,
      [[1, stack('blue', ...red(3))]],
      [stack('green', 'red'), stack('yellow')],
    );

    const result = await place(0, 0);

    expect(rowOf(result, 3)).toEqual([['green'], ['blue', ...red(4)], []]);
  });
});

describe('SOR-10 on a tie, the stack with the first coordinate key receives the run', () => {
  it('should_move_the_run_to_the_first_coordinate_key_when_both_runs_have_the_same_length', async () => {
    // Both top runs have 2 red tiles. The key of (0, 0) comes before the key of (1, 0).
    const { place } = sortRow(
      3,
      [[0, stack('blue', ...red(2))]],
      [stack('green', ...red(2)), stack('yellow')],
    );

    const result = await place(0, 1);

    expect(rowOf(result, 3)).toEqual([['blue', ...red(4)], ['green'], []]);
  });
});

describe('SOR-11 transfers cascade until no transfer is left', () => {
  it('should_resolve_the_next_transfer_when_a_transfer_uncovers_a_color_that_matches_a_neighbor', async () => {
    // The placed stack gives its red tile to (2, 0). Its blue tile is then on top, and it goes
    // to the longer blue run of (0, 0).
    const { place } = sortRow(
      3,
      [
        [0, stack('yellow', ...blue(2))],
        [2, stack('green', ...red(3))],
      ],
      [stack('blue', 'red'), stack('green')],
    );

    const result = await place(0, 1);

    expect(rowOf(result, 3)).toEqual([['yellow', ...blue(3)], [], ['green', ...red(4)]]);
  });
});

describe('SOR-12 a top run of 10 or more tiles removes the whole stack', () => {
  // The placed stack gives its 3 red tiles to the 6 red tiles of (0, 0). A top run of 9 tiles
  // is below the goal run, so the stack stays with its blue tile.
  it('should_keep_the_stack_when_a_transfer_makes_a_top_run_of_9_tiles', async () => {
    const { place, publisher } = sortRow(
      3,
      [[0, stack('blue', ...red(6))]],
      [stack(...red(3)), stack('yellow')],
    );

    const result = await place(0, 1);

    expect(rowOf(result, 3)).toEqual([['blue', ...red(9)], [], []]);
    expect(goalsDone(result)).toEqual(ClearedStacks.of(0));
    expect(publisher.events).toEqual([]);
    expect(result.score).toEqual(Score.of(0));
    expect(result.outcome).toBe(Outcome.playing);
  });
});

describe('SOR-13 each removed stack counts 1 goal', () => {
  it('should_count_2_goals_when_one_turn_removes_2_stacks', async () => {
    const { place, publisher } = twoClearsInOneTurn();

    const result = await place(0, 1);

    expect(goalsDone(result)).toEqual(ClearedStacks.of(2));
    expect(clearedStacks(publisher)).toEqual([
      { at: '0,0', height: TileCount.of(10) },
      { at: '2,0', height: TileCount.of(11) },
    ]);
    expect(rowOf(result, 3)).toEqual([[], [], []]);
    expect(result.outcome).toBe(Outcome.playing);
  });
});

describe('SOR-14 the level is won when it reaches its goals', () => {
  it('should_answer_victory_when_the_last_goal_is_reached', async () => {
    const { place, publisher } = sortRow(
      3,
      [[0, stack(...red(6))]],
      [stack(...red(4)), stack('blue')],
      1,
    );

    const result = await place(0, 1);

    expect(result.outcome).toBe(Outcome.victory);
    expect(goalsDone(result)).toEqual(ClearedStacks.of(1));
    expect(dataOf(publisher.events[1]).outcome).toBe(Outcome.victory);
  });

  it('should_answer_victory_when_the_last_goal_is_reached_and_no_stack_is_left_to_offer', async () => {
    // The level offers one stack, so the tray is empty after the move.
    const { place } = sortRow(3, [[0, stack(...red(6))]], [stack(...red(4))], 1);

    const result = await place(0, 1);

    expect(result.outcome).toBe(Outcome.victory);
    expect(sortViewData(result.payload as SortView).tray).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
  });
});

describe('SOR-15 the game is lost when the board is full', () => {
  it('should_answer_game_over_when_the_move_fills_the_last_empty_cell', async () => {
    // The tray still offers the green stack, but no cell is free.
    const { place, publisher } = sortRow(2, [[0, stack('blue')]], [stack('red'), stack('green')]);

    const result = await place(0, 1);

    expect(result.outcome).toBe(Outcome.gameOver);
    expect(result.freeSpaces).toEqual([]);
    expect(goalsDone(result)).toEqual(ClearedStacks.of(0));
    expect(publisher.events).toHaveLength(1);
    expect(dataOf(publisher.events[0]).outcome).toBe(Outcome.gameOver);
  });
});

describe('SOR-16 the game is lost when no stack is left to offer', () => {
  it('should_answer_game_over_when_the_last_offered_stack_is_placed_before_the_goal', async () => {
    // The level offers one stack. Two cells stay free after the move.
    const { place, publisher } = sortRow(3, [], [stack('red')]);

    const result = await place(0, 0);

    expect(result.outcome).toBe(Outcome.gameOver);
    expect(result.freeSpaces).toHaveLength(2);
    expect(goalsDone(result)).toEqual(ClearedStacks.of(0));
    expect(publisher.events).toHaveLength(1);
    expect(dataOf(publisher.events[0]).outcome).toBe(Outcome.gameOver);
  });
});

describe('SOR-18 each removed stack gives 10 points for each of its tiles', () => {
  it('should_give_0_points_when_a_turn_removes_no_stack', async () => {
    // The placed stack gives its 2 red tiles to (0, 0), and no stack reaches 10 tiles of one color.
    const { place, publisher } = sortRow(
      3,
      [[0, stack('blue', ...red(3))]],
      [stack('green', ...red(2)), stack('yellow')],
    );

    const result = await place(0, 1);

    expect(publisher.events).toEqual([]);
    expect(result.score).toEqual(Score.of(0));
  });

  it('should_give_10_points_per_tile_when_a_turn_removes_1_stack', async () => {
    // The cleared stack holds 11 tiles: a green tile below 10 red tiles.
    const { place, publisher } = sortRow(
      3,
      [[0, stack('green', ...red(6))]],
      [stack(...red(4)), stack('blue')],
    );

    const result = await place(0, 1);

    expect(clearedStacks(publisher)).toEqual([{ at: '0,0', height: TileCount.of(11) }]);
    expect(result.score).toEqual(Score.of(110));
  });

  it('should_add_the_points_of_both_stacks_when_a_turn_removes_2_stacks', async () => {
    const { place } = twoClearsInOneTurn();

    const result = await place(0, 1);

    // 10 points for each of the 10 tiles of the first stack and the 11 tiles of the second.
    expect(result.score).toEqual(Score.of(100 + 110));
  });
});

describe('SOR-22 a cell with no tiles is free again', () => {
  it('should_accept_a_stack_when_the_cell_lost_all_its_tiles_in_an_earlier_turn', async () => {
    // The first move puts one red tile on (1, 0), and it goes to the longer red run of (0, 0).
    const { place } = sortRow(
      3,
      [[0, stack(...red(3))]],
      [stack('red'), stack('blue'), stack('green')],
    );

    const first = await place(0, 1);
    const second = await place(1, 1);

    expect(rowOf(first, 3)).toEqual([red(4), [], []]);
    expect(rowOf(second, 3)).toEqual([red(4), ['blue'], []]);
    expect(second.outcome).toBe(Outcome.playing);
  });
});
