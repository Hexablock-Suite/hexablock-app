/** @jest-environment node */
import { GameMoveMother } from '../support/mothers/game-move-mother';
import { LinesMoveMother } from '../support/mothers/move-lines-mother';
import { MergeMoveMother } from '../support/mothers/move-merge-mother';
import { SortMoveMother } from '../support/mothers/move-sort-mother';
import { MoveEventsTestingApi } from '../support/testing-api/moves/move-events-testing-api';

// The events of a move (issue #361, part 1 of #277). Each test plays one move of a game
// through the real engine and `ApplyMove`, and the Testing API keeps the events of the move.
// It reads an event as a listener of the edge does.

const threeLineGame = () =>
  new MoveEventsTestingApi().givenALinesGame(LinesMoveMother.threeLineBoard());

const firstPlacement = () => GameMoveMother.linesPlacement(0, 0);

const { axis, forward } = MergeMoveMother;

describe('ApplyMove events of a move', () => {
  it('should_deliver_one_lines_cleared_of_3_lines_when_a_lines_placement_clears_3_lines', async () => {
    const api = await threeLineGame().whenAMoveIsPlayed(firstPlacement());

    // The `PiecePlaced` event of the placement comes first (#293).
    api
      .thenItSucceeds()
      .thenTheEventCountIs(2)
      .thenTheLinesClearedEventCarries('hexa-lines', {
        lines: 3,
        cells: ['0,0', '1,0', '2,0', '0,1', '0,2', '1,1', '1,2'],
      });
  });

  it('should_deliver_one_tile_merged_of_the_made_tile_when_a_merge_slide_merges_two_tiles', async () => {
    const api = await new MoveEventsTestingApi()
      .givenAMergeGame(MergeMoveMother.twoTilesOf2())
      .whenAMoveIsPlayed(forward(axis.q));

    // The `TilesSlid` event of the slide comes first (#293). The board has no tile source, so
    // the slide adds no tile.
    api
      .thenItSucceeds()
      .thenTheEventCountIs(2)
      .thenTheTileMergedEventCarries('hexa-merge', { tile: 4 });
  });

  it('should_deliver_one_stack_cleared_with_its_cell_and_height_when_a_sort_turn_clears_a_stack', async () => {
    const api = await new MoveEventsTestingApi()
      .givenASortGame(SortMoveMother.oneClearState())
      .whenAMoveIsPlayed(GameMoveMother.sortPlacement(0, 1));

    // The `StackPlaced` event and the `RunTransferred` event that filled the stack come first (#293).
    api
      .thenItSucceeds()
      .thenTheEventCountIs(3)
      .thenTheStackClearedEventCarries('hexa-sort', { at: '0,0', height: 11 });
  });

  it('should_deliver_the_events_of_the_move_before_the_game_ended_event_when_the_move_ends_the_game', async () => {
    const api = await new MoveEventsTestingApi()
      .givenASortGame(SortMoveMother.lastGoalState())
      .whenAMoveIsPlayed(GameMoveMother.sortPlacement(0, 1));

    api
      .thenItSucceeds()
      .thenTheEventCountIs(4)
      .thenAnEventClearsAStackOfHeight(2, 10)
      .thenAnEventEndsTheGame(3, 'hexa-sort');
  });

  it('should_deliver_no_new_event_when_the_rules_reject_the_next_move', async () => {
    // The first placement took the piece of two cells, so the tray holds one piece.
    // No piece is at the tray position 1.
    const api = await threeLineGame()
      .givenAPlayedMove(firstPlacement())
      .givenTheEventsAreRemembered()
      .whenAMoveIsPlayed(GameMoveMother.linesPlacement(2, 2, 1));

    api.thenItFailsWith('move-rejected').thenOnlyTheRememberedEventsExist(2);
  });
});
