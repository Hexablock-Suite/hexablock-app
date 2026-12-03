/** @jest-environment node */
import type { MoveResult } from '../../src/application/game/move-result';
import { GameId } from '../../src/domain/shared/game-id';
import { CompositionRoot } from '../../src/infrastructure/composition-root';
import { valueOf } from '../support/application/game-use-cases';
import { RecordingLogger } from '../support/application/recording-logger';
import { ManualClock } from '../support/engine/manual-clock';

// Issue #579, case R1: the board size of each game on the hexagon (LIN-01, MER-10, SOR-01).
// `StartGame` comes from the composition root, so the test reads the sizes that the root registers.
// A space is a cell of the answer or a free space: the two lists name each space of the board once.

// A root with a manual clock and no store, as the app builds it for a first start.
function testRoot(): CompositionRoot {
  return new CompositionRoot({ clock: new ManualClock(), logger: new RecordingLogger() });
}

// The count of spaces of the board of a started game.
function spacesOf(started: MoveResult<unknown, unknown>): number {
  return started.cells.length + started.freeSpaces.length;
}

// The count of spaces of a new game of `gameId` on the hexagon, started with no level id.
async function spacesAtStart(gameId: string): Promise<number> {
  const { startGame } = testRoot().gameUseCases(GameId.of(gameId));
  return spacesOf(valueOf(await startGame.execute({})));
}

describe('StartGame board size on the hexagon', () => {
  // A hexagon of radius 4 holds 61 spaces.
  it('should_offer_61_spaces_when_a_lines_game_starts_on_the_hexagon', async () => {
    const spaces = await spacesAtStart('hexa-lines');

    expect(spaces).toBe(61);
  });

  // A hexagon of radius 2 holds 19 spaces.
  it('should_offer_19_spaces_when_a_merge_game_starts_on_the_hexagon', async () => {
    const spaces = await spacesAtStart('hexa-merge');

    expect(spaces).toBe(19);
  });

  // A start with no level id starts the default Sort game, not a level file.
  it('should_offer_19_spaces_when_the_default_sort_game_starts_on_the_hexagon', async () => {
    const spaces = await spacesAtStart('hexa-sort');

    expect(spaces).toBe(19);
  });
});
