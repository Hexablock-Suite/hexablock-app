/** @jest-environment node */
import { HexAxis, hex } from '../../src/domain/engine/geometry/hex-topology';
import { Slide, SlideSense } from '../../src/domain/variants/hexa-merge/slide';
import { MergeMovesTestingApi } from '../support/testing-api/moves/merge-moves-testing-api';
import { RegisteredMergeStartsTestingApi } from '../support/testing-api/moves/merge-starts-testing-api';
import { mergeState } from '../support/variants/hexa-merge/merge-game';

// Issue #579, case R6: the values of the Merge tiles (MER-01). A new tile is a 2 or a 4,
// and two equal tiles merge into one tile of double value.

// Each start through the root draws a new seed, so 30 starts give 60 first tiles.
const STARTS = 30;

describe('Merge tile values in the game use cases', () => {
  // The first board holds two tiles (D23). The shared root draws the next seed at each start;
  // the approved ordered-start exception checks both values across those same 30 starts (#637,
  // https://github.com/Hexablock-Suite/hexablock-app/issues/637#issuecomment-7641393580).
  it('should_start_with_tiles_of_2_or_4_when_a_merge_game_starts', async () => {
    const api = await new RegisteredMergeStartsTestingApi().whenGamesStart(STARTS);

    api.thenEveryStartShowsTiles(2).thenTheTileValuesAcrossTheStartsAre([2, 4]);
  });

  // Two tiles of 2 lie on the axis q of a hexagon of radius 1, and no new tile appears.
  // The slide forward on q packs them at its leading edge (1, 0).
  it('should_make_a_tile_of_double_value_when_two_equal_tiles_merge', async () => {
    const api = await new MergeMovesTestingApi()
      .givenABoard(
        mergeState([
          [hex(0, 0), 2],
          [hex(1, 0), 2],
        ]),
      )
      .whenAMoveIsPlayed(Slide.of(HexAxis.q, SlideSense.forward));

    api.thenTheCellsComparedTo(hex(1, 0), [[true, 4]]);
  });
});
