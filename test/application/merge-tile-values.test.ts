/** @jest-environment node */
import { RegisteredMergeStartsTestingApi } from '../support/testing-api/moves/merge-starts-testing-api';

// Issue #579, case R6: the values of the Merge tiles (MER-01). A new tile is a 2 or a 4.
// The cases of MER-04 check the value that a merge makes (`merge-business-rules.test.ts`).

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
});
