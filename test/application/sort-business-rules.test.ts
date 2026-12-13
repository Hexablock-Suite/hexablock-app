/** @jest-environment node */
import { SortMoveMother, type SortRow } from '../support/mothers/move-sort-mother';
import { SortMovesTestingApi } from '../support/testing-api/moves/sort-moves-testing-api';
import { stack, tiles } from '../support/variants/hexa-sort/sort-game';

// The tray, placement, transfer, cascade, goal, score and end rules of Hexa Sort, SOR-02 to SOR-16,
// SOR-18 and SOR-22 of section 12 of `docs/REQUIREMENTS.md` (issues #570, #561 and #524).
// The cases of SOR-01, SOR-02, SOR-04, SOR-19 and SOR-20 that `StartGame` answers are in
// `start-game-board-size.test.ts` and `start-game-sort-level.test.ts`. Each case plays
// its moves through `ApplyMove` on the real engine, with the rules of Hexa Sort and the scoring
// that `SortFactory` gives a game. The Testing API keeps the events and reads each one as
// a listener of the edge does. The cases start from a chosen board of one row of square cells,
// because a Sort level starts with an empty board.
// The cells of a row are (0, 0), (1, 0) and so on, so each cell has at most two neighbors.
// A stack of 10 tiles of one color on top clears.

// A Sort game on a row of `length` cells. `content` gives the stack of each filled column,
// the tray offers `offered` from a fixed list, and the level needs `goalsNeeded` cleared stacks.
function sortRow(
  length: number,
  content: SortRow['content'],
  offered: SortRow['offered'],
  goalsNeeded?: SortRow['goalsNeeded'],
) {
  return new SortMovesTestingApi().givenARow({ length, content, offered, goalsNeeded });
}

const red = (count: number) => tiles('red', count);
const blue = (count: number) => tiles('blue', count);

const twoClearsInOneTurn = () =>
  new SortMovesTestingApi().givenARow(SortMoveMother.twoClearsInOneTurn());

describe('SOR-02 the player chooses one stack of the tray', () => {
  it('should_place_the_chosen_stack_when_the_player_plays_the_second_tray_slot', async () => {
    const api = await sortRow(
      3,
      [],
      [stack('red'), stack('blue'), stack('green')],
    ).whenAStackIsPlaced(1, 0);

    api
      .thenTheRowShows([['blue'], [], []])
      .thenTheTrayShows([stack('red'), undefined, stack('green')]);
  });
});

describe('SOR-03 the tray takes 3 new stacks only when its three slots are used', () => {
  it('should_offer_3_new_stacks_when_the_third_stack_of_the_tray_is_placed', async () => {
    // The stacks go on the columns 0, 2 and 4, so no two of them touch and no run moves.
    const api = await sortRow(
      5,
      [],
      [
        stack('red'),
        stack('blue'),
        stack('green'),
        stack('yellow'),
        stack('red', 'blue'),
        stack('blue', 'green'),
      ],
    )
      .givenAPlacedStack(0, 0)
      .givenAPlacedStack(1, 2)
      .whenAStackIsPlaced(2, 4);

    api.thenTheTrayShows([stack('yellow'), stack('red', 'blue'), stack('blue', 'green')]);
  });
});

describe('SOR-04 the tray offers the stacks that are left', () => {
  it('should_offer_the_remaining_stack_when_the_third_stack_is_placed_and_the_fixed_list_holds_one_more', async () => {
    // The fixed list holds 4 stacks, so the refill gives 1 stack and 2 empty slots.
    const api = await sortRow(5, [], [stack('red'), stack('blue'), stack('green'), stack('yellow')])
      .givenAPlacedStack(0, 0)
      .givenAPlacedStack(1, 2)
      .whenAStackIsPlaced(2, 4);

    api.thenTheTrayShows([stack('yellow'), undefined, undefined]).thenTheOutcomeIs('playing');
  });
});

describe('SOR-05 a stack is placed only from a filled tray slot', () => {
  it('should_answer_move_rejected_when_the_tray_slot_is_empty', async () => {
    // The first placement empties the slot 0, and the slot stays empty while the tray holds stacks.
    const api = await sortRow(3, [], [stack('red'), stack('blue'), stack('green')])
      .givenAPlacedStack(0, 0)
      .whenAStackIsPlaced(0, 2);

    api.thenItFailsWith('move-rejected').thenTheAnswerGivesNoEvents();
  });

  it('should_answer_move_rejected_when_the_tray_has_no_such_slot', async () => {
    // The tray has the slots 0 to 2.
    const api = await sortRow(
      3,
      [],
      [stack('red'), stack('blue'), stack('green')],
    ).whenAStackIsPlaced(3, 2);

    api.thenItFailsWith('move-rejected').thenTheAnswerGivesNoEvents();
  });
});

describe('SOR-06 a stack is placed only on an empty cell of the board', () => {
  it('should_answer_move_rejected_when_the_cell_holds_a_stack', async () => {
    const api = await sortRow(
      3,
      [[0, stack('blue')]],
      [stack('red'), stack('green')],
    ).whenAStackIsPlaced(0, 0);

    api.thenItFailsWith('move-rejected').thenTheAnswerGivesNoEvents();
  });

  it('should_answer_move_rejected_when_the_cell_is_outside_the_board', async () => {
    // The row has the columns 0 to 2, so the column 3 lies outside the board.
    const api = await sortRow(3, [], [stack('red'), stack('green')]).whenAStackIsPlaced(0, 3);

    api.thenItFailsWith('move-rejected').thenTheAnswerGivesNoEvents();
  });
});

describe('SOR-07 each placed stack counts 1 move', () => {
  // The first placement empties the slot 0 and fills the column 0. Each row gives the slot and
  // the column of a refused placement: an empty slot, a filled cell, and a cell outside the board.
  it.each([
    [0, 2],
    [1, 0],
    [1, 5],
  ])('should_keep_the_move_count_when_a_sort_move_is_rejected', async (slot, col) => {
    // A rejected move gives no state, so the case plays one valid move and reads its count.
    const api = await sortRow(5, [], [stack('red'), stack('blue'), stack('green')])
      .givenAPlacedStack(0, 0)
      .givenARefusedPlacement(slot, col)
      .whenAStackIsPlaced(1, 2);

    api.thenTheGivenMovesWereRejected().thenTheMoveCountIs(2);
  });

  it('should_count_only_the_placed_stacks_when_three_sort_moves_of_the_same_game_are_rejected', async () => {
    // One game refuses the three placements of the rows above, one after the other.
    const api = await sortRow(5, [], [stack('red'), stack('blue'), stack('green')])
      .givenAPlacedStack(0, 0)
      .givenARefusedPlacement(0, 2)
      .givenARefusedPlacement(1, 0)
      .givenARefusedPlacement(1, 5)
      .whenAStackIsPlaced(1, 2);

    api.thenTheGivenMovesWereRejected().thenTheMoveCountIs(2);
  });
});

describe('SOR-08 the whole top run of the shared color moves', () => {
  it('should_move_the_whole_top_run_when_the_placed_stack_gives_its_color_to_a_neighbor', async () => {
    const api = await sortRow(
      3,
      [[0, stack('blue', ...red(3))]],
      [stack('green', ...red(2)), stack('yellow')],
    ).whenAStackIsPlaced(0, 1);

    api.thenTheRowShows([['blue', ...red(5)], ['green'], []]);
  });

  it('should_move_the_whole_top_run_into_the_placed_stack_when_the_placed_stack_has_the_longer_run', async () => {
    const api = await sortRow(
      3,
      [[0, stack('blue', ...red(2))]],
      [stack('green', ...red(3)), stack('yellow')],
    ).whenAStackIsPlaced(0, 1);

    api.thenTheRowShows([['blue'], ['green', ...red(5)], []]);
  });

  it('should_resolve_each_neighbor_when_the_placed_stack_touches_two_stacks_of_its_color', async () => {
    const api = await sortRow(
      3,
      [
        [0, stack('blue', ...red(2))],
        [2, stack('yellow', ...red(2))],
      ],
      [stack('green', ...red(3)), stack('blue')],
    ).whenAStackIsPlaced(0, 1);

    api.thenTheRowShows([['blue'], ['green', ...red(7)], ['yellow']]);
  });
});

describe('SOR-09 the transfer goes to the stack with the longer top run', () => {
  it('should_move_the_run_to_the_stack_with_the_longer_run_when_two_neighbors_share_the_top_color', async () => {
    // The placed stack on (0, 0) has the first coordinate key, so only the longer run of (1, 0)
    // makes (1, 0) the receiver.
    const api = await sortRow(
      3,
      [[1, stack('blue', ...red(3))]],
      [stack('green', 'red'), stack('yellow')],
    ).whenAStackIsPlaced(0, 0);

    api.thenTheRowShows([['green'], ['blue', ...red(4)], []]);
  });

  it('should_move_the_run_to_the_longer_top_run_when_the_other_stack_holds_more_tiles', async () => {
    // The stack of (0, 0) holds 4 tiles and 3 of them are red, but its top run is 1 red tile.
    // The top run of the placed stack is 2 red tiles.
    const api = await sortRow(
      3,
      [[0, stack('red', 'red', 'blue', 'red')]],
      [stack('green', ...red(2)), stack('yellow')],
    ).whenAStackIsPlaced(0, 1);

    api.thenTheRowShows([['red', 'red', 'blue'], ['green', ...red(3)], []]);
  });

  it('should_move_only_the_placed_run_when_one_of_two_neighbors_of_its_color_has_the_longest_run', async () => {
    // The stack of (0, 0) is no neighbor of the receiver (2, 0), so it keeps its red tile.
    const api = await sortRow(
      3,
      [
        [0, stack('blue', 'red')],
        [2, stack(...red(3))],
      ],
      [stack(...red(2)), stack('green')],
    ).whenAStackIsPlaced(0, 1);

    api.thenTheRowShows([['blue', 'red'], [], red(5)]);
  });
});

describe('SOR-10 on a tie, the stack with the first coordinate key receives the run', () => {
  it('should_move_the_run_to_the_first_coordinate_key_when_both_runs_have_the_same_length', async () => {
    // Both top runs have 2 red tiles. The key of (0, 0) comes before the key of (1, 0).
    const api = await sortRow(
      3,
      [[0, stack('blue', ...red(2))]],
      [stack('green', ...red(2)), stack('yellow')],
    ).whenAStackIsPlaced(0, 1);

    api.thenTheRowShows([['blue', ...red(4)], ['green'], []]);
  });
});

describe('SOR-11 transfers cascade until no transfer is left', () => {
  it('should_resolve_the_next_transfer_when_a_transfer_uncovers_a_color_that_matches_a_neighbor', async () => {
    // The placed stack gives its red tile to (2, 0). Its blue tile is then on top, and it goes
    // to the longer blue run of (0, 0).
    const api = await sortRow(
      3,
      [
        [0, stack('yellow', ...blue(2))],
        [2, stack('green', ...red(3))],
      ],
      [stack('blue', 'red'), stack('green')],
    ).whenAStackIsPlaced(0, 1);

    api.thenTheRowShows([['yellow', ...blue(3)], [], ['green', ...red(4)]]);
  });

  it('should_resolve_the_next_transfer_when_a_neighbor_gives_its_run_and_uncovers_a_matching_color', async () => {
    // The stack of (1, 0) gives its red tile to the placed stack of (2, 0). Its blue tile is then
    // on top, and it goes to the longer blue run of (0, 0).
    const api = await sortRow(
      3,
      [
        [0, stack(...blue(2))],
        [1, stack('blue', 'red')],
      ],
      [stack(...red(2)), stack('green')],
    ).whenAStackIsPlaced(0, 2);

    api.thenTheRowShows([blue(3), [], red(3)]);
  });
});

describe('SOR-12 a top run of 10 or more tiles removes the whole stack', () => {
  // The placed stack gives its 3 red tiles to the 6 red tiles of (0, 0). A top run of 9 tiles
  // is below the goal run, so the stack stays with its blue tile.
  const topRunOf9 = () =>
    sortRow(3, [[0, stack('blue', ...red(6))]], [stack(...red(3)), stack('yellow')]);

  it('should_keep_the_stack_when_a_transfer_makes_a_top_run_of_9_tiles', async () => {
    const api = await topRunOf9().whenAStackIsPlaced(0, 1);

    api.thenTheRowShows([['blue', ...red(9)], [], []]).thenNoStackIsCleared();
  });

  it('should_count_no_goal_when_a_transfer_makes_a_top_run_of_9_tiles', async () => {
    const api = await topRunOf9().whenAStackIsPlaced(0, 1);

    api.thenTheClearedStacksAre(0);
  });
});

describe('SOR-13 each removed stack counts 1 goal', () => {
  it('should_count_2_goals_when_one_turn_removes_2_stacks', async () => {
    const api = await twoClearsInOneTurn().whenAStackIsPlaced(0, 1);

    api
      .thenTheClearedStacksAre(2)
      .thenTheClearedStackEventsAre([
        { at: '0,0', height: 10 },
        { at: '2,0', height: 11 },
      ])
      .thenTheRowShows([[], [], []])
      .thenTheOutcomeIs('playing');
  });
});

describe('SOR-14 the level is won when it reaches its goals', () => {
  it('should_answer_victory_when_the_last_goal_is_reached', async () => {
    const api = await sortRow(
      3,
      [[0, stack(...red(6))]],
      [stack(...red(4)), stack('blue')],
      1,
    ).whenAStackIsPlaced(0, 1);

    api.thenTheOutcomeIs('victory').thenTheClearedStacksAre(1).thenOneGameEndedEventSays('victory');
  });

  it('should_answer_victory_when_the_last_goal_is_reached_and_no_stack_is_left_to_offer', async () => {
    // The level offers one stack, so the tray is empty after the move.
    const api = await sortRow(3, [[0, stack(...red(6))]], [stack(...red(4))], 1).whenAStackIsPlaced(
      0,
      1,
    );

    api.thenTheOutcomeIs('victory').thenTheTrayShows([undefined, undefined, undefined]);
  });
});

describe('SOR-15 the game is lost when the board is full', () => {
  it('should_answer_game_over_when_the_move_fills_the_last_empty_cell', async () => {
    // The tray still offers the green stack, but no cell is free.
    const api = await sortRow(
      2,
      [[0, stack('blue')]],
      [stack('red'), stack('green')],
    ).whenAStackIsPlaced(0, 1);

    api
      .thenTheOutcomeIs('game-over')
      .thenNoSpaceIsFree()
      .thenTheClearedStacksAre(0)
      .thenOneGameEndedEventSays('game-over');
  });
});

describe('SOR-16 the game is lost when no stack is left to offer', () => {
  it('should_answer_game_over_when_the_last_offered_stack_is_placed_before_the_goal', async () => {
    // The level offers one stack. Two cells stay free after the move.
    const api = await sortRow(3, [], [stack('red')]).whenAStackIsPlaced(0, 0);

    api
      .thenTheOutcomeIs('game-over')
      .thenTheFreeSpaceCountIs(2)
      .thenTheClearedStacksAre(0)
      .thenOneGameEndedEventSays('game-over');
  });
});

describe('SOR-18 each removed stack gives 10 points for each of its tiles', () => {
  it('should_give_0_points_when_a_turn_removes_no_stack', async () => {
    // The placed stack gives its 2 red tiles to (0, 0), and no stack reaches 10 tiles of one color.
    const api = await sortRow(
      3,
      [[0, stack('blue', ...red(3))]],
      [stack('green', ...red(2)), stack('yellow')],
    ).whenAStackIsPlaced(0, 1);

    api.thenNoStackIsCleared().thenTheScoreIs(0);
  });

  it('should_give_10_points_per_tile_when_a_turn_removes_1_stack', async () => {
    // The cleared stack holds 11 tiles: a green tile below 10 red tiles.
    const api = await sortRow(
      3,
      [[0, stack('green', ...red(6))]],
      [stack(...red(4)), stack('blue')],
    ).whenAStackIsPlaced(0, 1);

    api.thenTheClearedStackEventsAre([{ at: '0,0', height: 11 }]).thenTheScoreIs(110);
  });

  it('should_add_the_points_of_both_stacks_when_a_turn_removes_2_stacks', async () => {
    const api = await twoClearsInOneTurn().whenAStackIsPlaced(0, 1);

    // 10 points for each of the 10 tiles of the first stack and the 11 tiles of the second.
    api.thenTheScoreIs(100 + 110);
  });
});

describe('SOR-22 a cell with no tiles is free again', () => {
  it('should_accept_a_stack_when_the_cell_lost_all_its_tiles_in_an_earlier_turn', async () => {
    // The first move puts one red tile on (1, 0), and it goes to the longer red run of (0, 0).
    const api = await sortRow(
      3,
      [[0, stack(...red(3))]],
      [stack('red'), stack('blue'), stack('green')],
    )
      .givenAPlacedStack(0, 1)
      .whenAStackIsPlaced(1, 1);

    api.thenTheRowShows([red(4), ['blue'], []]).thenTheOutcomeIs('playing');
  });
});
