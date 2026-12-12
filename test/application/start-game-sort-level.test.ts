/** @jest-environment node */
import { LevelFileMother, type LevelFile } from '../support/mothers/level-file-mother';
import { LevelFileStartTestingApi } from '../support/testing-api/game/level-file-start-testing-api';
import { SortStartTestingApi } from '../support/testing-api/game/sort-start-testing-api';
import { sortLevelFile } from '../support/variants/hexa-sort/sort-level-file';

// Issue #496: a Sort level file comes from outside the app, from the bundled files or from the
// backend. `StartGame` runs the real `LevelGameFactories` and the real level builder of Sort over a
// level repository double that holds one broken level file. Each row breaks one check that the
// builder or a value object runs on the file. The start fails with the text of that check, and
// the game repository keeps no game.

// The start of the one Sort level of `file`.
async function startOf(file: LevelFile) {
  return new LevelFileStartTestingApi().givenASortLevelFile(file).whenTheLevelOfTheFileStarts();
}

describe('StartGame of a Sort level whose file breaks the level format', () => {
  it.each([
    {
      file: LevelFileMother.sortWith('radius', 0),
      message: 'The radius of a Sort level needs a whole number of 1 or more.',
    },
    {
      file: LevelFileMother.sortWith('goals', '3'),
      message: 'The goals of a Sort level need a number.',
    },
    {
      file: LevelFileMother.sortWith('goals', 0),
      message: 'A goal count needs a whole number of 1 or more, not 0.',
    },
    {
      file: LevelFileMother.sortWith('source', { seed: 7 }),
      message: 'The source of a Sort level needs a seed and colors, or stacks.',
    },
    {
      file: LevelFileMother.sortWith('source', { seed: 7, colors: ['red', 5] }),
      message: 'A color of a Sort level is a text.',
    },
    {
      file: LevelFileMother.sortWith('stars', [{ maxMoves: '40' }]),
      message: 'A star of a Sort level needs a move count.',
    },
    {
      file: LevelFileMother.sortWith('stars', []),
      message: 'A Sort level needs one item or more in each list.',
    },
  ])(
    'should_answer_start_failed_with_the_text_of_the_check_when_the_sort_level_file_breaks_it',
    async ({ file, message }) => {
      const api = await startOf(file);

      api.thenTheStartFailsWithTheText(message);
    },
  );

  // SOR-21: the square level names its own figure, so the hexagon does not lock it.
  it('should_answer_start_failed_when_the_sort_level_file_is_of_another_geometry', async () => {
    const api = await startOf(LevelFileMother.invented('sort-square-01'));

    api.thenTheStartFailsWithTheText(
      'A Sort level builder cannot build the board of another topology.',
    );
  });
});

// The seeds 0 to 39, one for each start.
const SEEDS = Array.from({ length: 40 }, (_, seed) => seed);

// SOR-19 (issue #352, decision of 2026-11-24, #570): a seeded stack holds 1 to 3 color runs, and
// never more runs than the level has colors. Two runs next to each other have other colors, so a
// level of one color gives stacks of one run, and a level of two colors gives stacks of one or two
// runs. One seed covers only its own draws, so the case starts the level with each seed of
// `SEEDS` and checks that the most runs of a stack reach the count of the colors and stay there.
describe('StartGame of a seeded Sort level with one or two colors', () => {
  it.each([{ colors: ['red'] }, { colors: ['red', 'blue'] }])(
    'should_offer_stacks_with_no_more_runs_than_colors_when_a_level_has_1_or_2_colors',
    async ({ colors }) => {
      const api = await new LevelFileStartTestingApi().whenTheSeededLevelStartsWithEachSeed(
        colors,
        SEEDS,
      );

      api.thenTheMostRunsOfAnOfferedStackAre(colors.length);
    },
  );
});

// SOR-04 and D29 (#353, #570): a level with a fixed list of stacks offers its stacks in their
// order. A list of 2 stacks fills 2 slots of the tray of 3, and the third slot stays empty.
describe('StartGame of a Sort level with a short fixed list', () => {
  it('should_offer_only_the_remaining_stacks_when_the_fixed_list_of_a_level_is_shorter_than_the_tray', async () => {
    const api = await startOf(
      LevelFileMother.fixedSort({ levelId: 'sort-11', stacks: [['red', 'blue'], ['green']] }),
    );

    api.thenTheTrayShows(['red', 'blue'], ['green'], undefined);
  });
});

// SOR-20, A4 and APP-NFR-07 (#570): the seed of a level file fixes its stacks. The random source
// double gives the second match another draw, and the level keeps its own seed.
describe('StartGame of a seeded Sort level started twice', () => {
  it('should_offer_the_same_stacks_when_one_seeded_level_starts_twice', async () => {
    const api = await new LevelFileStartTestingApi()
      .givenASortLevelFileWithANewDrawForEachMatch(sortLevelFile())
      .whenTheLevelOfTheFileStartsTwice();

    api.thenTheTwoTraysAreEqual();
  });
});

// The default Sort game of the composition root (#353, #417, #570): a level seeded each match, on
// the hexagon, with 3 colors. The root takes one draw of its random driver for each new match.
describe('StartGame of the default Sort game', () => {
  // SOR-02 and D29: the tray offers 3 stacks.
  it('should_offer_3_stacks_when_a_sort_game_starts', async () => {
    const api = await new SortStartTestingApi().whenTheDefaultSortGameStarts();

    api.thenTheTrayOffersThreeStacks();
  });

  // SOR-19 (#352): each stack holds 2 to 6 tiles in 1 to 3 runs. One draw covers only its own
  // stacks, so the root starts the game 40 times, and the stacks reach each limit.
  it('should_offer_stacks_of_2_to_6_tiles_in_1_to_3_runs_when_the_draws_reach_each_limit', async () => {
    const api = await new SortStartTestingApi().whenTheDefaultSortGameStartsTimes(40);

    api.thenTheStacksSpan({ tiles: [2, 6], runs: [1, 3] });
  });

  // SOR-20 (#417): the default game draws a new seed in each match.
  it('should_offer_other_stacks_when_the_default_sort_game_starts_twice_with_another_seed', async () => {
    const api = await new SortStartTestingApi().whenTheDefaultSortGameStartsTimes(2);

    api.thenTheTwoTraysDiffer();
  });
});

// The first tray of a seeded Sort level.
async function firstTrayOf(seed: number, colors: readonly string[]) {
  return startOf(LevelFileMother.sortWith('source', { seed, colors }));
}

// APP-NFR-07, A4 and issue #352: the seed of a level file fixes the stacks, and each color of the
// level can be drawn.
describe('StartGame of a seeded Sort level with three colors', () => {
  const colors = ['red', 'blue', 'green'];

  it('should_offer_other_stacks_when_the_level_file_names_another_seed', async () => {
    const first = await firstTrayOf(42, colors);
    const second = await firstTrayOf(43, colors);

    second.thenTheTrayDiffersFromTheTrayOf(first);
  });

  it('should_offer_every_color_of_the_level_when_the_first_tray_of_seed_42_is_drawn', async () => {
    const tray = await firstTrayOf(42, colors);

    tray.thenTheTrayHoldsEveryColor(colors);
  });
});
