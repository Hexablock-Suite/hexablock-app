/** @jest-environment node */
import { GameIdMother } from '../support/mothers/game-id-mother';
import { RootStartTestingApi } from '../support/testing-api/game/root-start-testing-api';

// Issue #579, case R1: the board size of each game on the hexagon (LIN-01, MER-10, SOR-01).
// `StartGame` comes from the composition root, so the test reads the sizes that the root registers.

describe('StartGame board size on the hexagon', () => {
  // A hexagon of radius 4 holds 61 spaces.
  it('should_offer_61_spaces_when_a_lines_game_starts_on_the_hexagon', async () => {
    const api = await new RootStartTestingApi().whenAGameStarts(GameIdMother.lines());

    api.thenTheBoardOffersSpaces(61);
  });

  // A hexagon of radius 3 holds 37 spaces.
  it('should_offer_37_spaces_when_a_merge_game_starts_on_the_hexagon', async () => {
    const api = await new RootStartTestingApi().whenAGameStarts(GameIdMother.merge());

    api.thenTheBoardOffersSpaces(37);
  });

  // A start with no level id starts the default Sort game, not a level file.
  it('should_offer_19_spaces_when_the_default_sort_game_starts_on_the_hexagon', async () => {
    const api = await new RootStartTestingApi().whenAGameStarts(GameIdMother.sort());

    api.thenTheBoardOffersSpaces(19);
  });
});
