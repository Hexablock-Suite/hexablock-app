/** @jest-environment node */
import { LevelGameFactories } from '../../src/adapters/level-game-factories';
import sort01 from '../../src/adapters/levels/sort/sort-01.json';
import { StartGame } from '../../src/application/game/start-game';
import type { LevelRepository } from '../../src/application/ports/level-repository';
import { HexGeometry } from '../../src/domain/engine/geometry/hex-geometry';
import type { HexCoord } from '../../src/domain/engine/geometry/hex-topology';
import { LevelDefinition } from '../../src/domain/progress/level-definition';
import { LevelId } from '../../src/domain/progress/level-id';
import { GameId } from '../../src/domain/shared/game-id';
import { TopologyId } from '../../src/domain/shared/topology-id';
import type { ColorStack } from '../../src/domain/variants/hexa-sort/color-stack';
import type { PlaceStack } from '../../src/domain/variants/hexa-sort/place-stack';
import { sortLevelVariant } from '../../src/domain/variants/hexa-sort/sort-level-variant';
import type { SortState } from '../../src/domain/variants/hexa-sort/sort-state';
import { errorOf, MemoryGameRepository } from '../support/application/game-use-cases';
import { ManualClock } from '../support/engine/manual-clock';
import { CountingMatchIds } from '../support/engine/match-id';
import { seededRandom } from '../support/engine/step-random';
import { sortLevelFile } from '../support/variants/hexa-sort/sort-level-file';

// Issue #496: a Sort level file comes from outside the app, from the bundled files or from the
// backend. `StartGame` runs the real `LevelGameFactories` and the real level builder of Sort over a
// level repository double that holds one broken level file. Each row breaks one check that the
// builder or a value object runs on the file. The start fails with the text of that check, and
// the game repository keeps no game.

const SORT = GameId.of('hexa-sort');

// The data of one level file of the shared format.
type LevelFile = Parameters<typeof LevelDefinition.of>[0];

// The code and the text of the failed start of `file` on the hexagon, and whether a game runs.
async function failedStartOf(file: LevelFile) {
  const level = LevelDefinition.of(file);
  const levels: LevelRepository = {
    list: async () => [level],
    levelOf: async (_gameId, levelId) => (level.levelId().equals(levelId) ? level : undefined),
    unavailable: async () => [],
  };
  const variant = sortLevelVariant(new HexGeometry(), seededRandom(1), new ManualClock());
  const games = new MemoryGameRepository<
    ColorStack,
    HexCoord,
    PlaceStack<HexCoord>,
    SortState<HexCoord>
  >();
  const factories = new LevelGameFactories(
    SORT,
    variant.factoryOf(LevelDefinition.of(sort01)),
    new CountingMatchIds(),
    levels,
    variant,
  );
  const startGame = new StartGame(factories, games, levels, undefined, SORT, TopologyId.hex);
  const error = errorOf(await startGame.execute({ levelId: LevelId.of(file.levelId) }));
  return { code: error.code, message: error.message, running: games.current() !== undefined };
}

// One field of the section of `sortLevelFile()` set to `value`.
function sortFileWith(field: string, value: unknown): LevelFile {
  const file = sortLevelFile();
  return { ...file, section: { ...file.section, [field]: value } };
}

describe('StartGame of a Sort level whose file breaks the level format', () => {
  it.each([
    {
      file: sortFileWith('radius', 0),
      message: 'The radius of a Sort level needs a whole number of 1 or more.',
    },
    {
      file: sortFileWith('goals', '3'),
      message: 'The goals of a Sort level need a number.',
    },
    {
      file: sortFileWith('goals', 0),
      message: 'A goal count needs a whole number of 1 or more, not 0.',
    },
    {
      file: sortFileWith('source', { seed: 7 }),
      message: 'The source of a Sort level needs a seed and colors, or stacks.',
    },
    {
      file: sortFileWith('source', { seed: 7, colors: ['red', 5] }),
      message: 'A color of a Sort level is a text.',
    },
    {
      file: sortFileWith('stars', [{ maxMoves: '40' }]),
      message: 'A star of a Sort level needs a move count.',
    },
    {
      file: sortFileWith('stars', []),
      message: 'A Sort level needs one item or more in each list.',
    },
  ])(
    'should_answer_start_failed_with_the_text_of_the_check_when_the_sort_level_file_breaks_it',
    async ({ file, message }) => {
      const answer = await failedStartOf(file);

      expect(answer).toEqual({ code: 'start-failed', message, running: false });
    },
  );
});
