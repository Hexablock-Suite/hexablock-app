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
import type { SortState, SortView } from '../../src/domain/variants/hexa-sort/sort-state';
import { errorOf, MemoryGameRepository, valueOf } from '../support/application/game-use-cases';
import { ManualClock } from '../support/engine/manual-clock';
import { CountingMatchIds } from '../support/engine/match-id';
import { seededRandom } from '../support/engine/step-random';
import { names } from '../support/variants/hexa-sort/sort-game';
import { sortLevelFile } from '../support/variants/hexa-sort/sort-level-file';
import { sortViewData } from '../support/variants/view-data';

// Issue #496: a Sort level file comes from outside the app, from the bundled files or from the
// backend. `StartGame` runs the real `LevelGameFactories` and the real level builder of Sort over a
// level repository double that holds one broken level file. Each row breaks one check that the
// builder or a value object runs on the file. The start fails with the text of that check, and
// the game repository keeps no game.

const SORT = GameId.of('hexa-sort');

// The data of one level file of the shared format.
type LevelFile = Parameters<typeof LevelDefinition.of>[0];

// A `StartGame` of Hexa Sort on the hexagon over a repository that holds the one level `file`,
// with the real level factories of Sort.
function startGameOf(file: LevelFile) {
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
  return {
    games,
    startGame: new StartGame(factories, games, levels, undefined, SORT, TopologyId.hex),
  };
}

// The code and the text of the failed start of `file`, and whether a game runs after it.
async function failedStartOf(file: LevelFile) {
  const { games, startGame } = startGameOf(file);
  const error = errorOf(await startGame.execute({ levelId: LevelId.of(file.levelId) }));
  return { code: error.code, message: error.message, running: games.current() !== undefined };
}

// The count of color runs of `stack`: a run is the top run of what stays when the runs above it
// leave (D21).
function runsOf(stack: ColorStack): number {
  let runs = 0;
  for (let rest = stack; !rest.isEmpty(); rest = rest.withoutTopRun()) runs += 1;
  return runs;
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

// Issue #352, decision of 2026-11-24: a seeded stack holds 1 to 3 color runs, and never more runs
// than the level has colors. Two runs next to each other have other colors, so a level of one
// color gives stacks of one run, and a level of two colors gives stacks of one or two runs.
describe('StartGame of a seeded Sort level with one or two colors', () => {
  it.each([
    { colors: ['red'], seed: 7 },
    { colors: ['red', 'blue'], seed: 2 },
  ])(
    'should_offer_stacks_with_no_more_runs_than_the_level_colors_when_a_seeded_level_has_one_or_two_colors',
    async ({ colors, seed }) => {
      const { startGame } = startGameOf(sortFileWith('source', { seed, colors }));

      const started = valueOf(await startGame.execute({ levelId: LevelId.of('sort-01') }));

      const runs = sortViewData(started.payload as SortView).tray.flatMap((stack) =>
        stack === undefined ? [] : [runsOf(stack)],
      );
      expect(runs).toHaveLength(3);
      expect(Math.max(...runs)).toBeLessThanOrEqual(colors.length);
    },
  );
});

// The colors of each stack of the first tray of a seeded Sort level, from the bottom tile up.
async function firstTrayOf(seed: number, colors: readonly string[]): Promise<string[][]> {
  const { startGame } = startGameOf(sortFileWith('source', { seed, colors }));
  const started = valueOf(await startGame.execute({ levelId: LevelId.of('sort-01') }));
  return sortViewData(started.payload as SortView).tray.flatMap((stack) =>
    stack === undefined ? [] : [names(stack)],
  );
}

// APP-NFR-07, A4 and issue #352: the seed of a level file fixes the stacks, and each color of the
// level can be drawn.
describe('StartGame of a seeded Sort level with three colors', () => {
  const colors = ['red', 'blue', 'green'];

  it('should_offer_other_stacks_when_the_level_file_names_another_seed', async () => {
    const first = await firstTrayOf(42, colors);
    const second = await firstTrayOf(43, colors);

    expect(second).not.toEqual(first);
  });

  it('should_offer_every_color_of_the_level_when_the_first_tray_of_seed_42_is_drawn', async () => {
    const tray = await firstTrayOf(42, colors);

    expect(new Set(tray.flat())).toEqual(new Set(colors));
  });
});
