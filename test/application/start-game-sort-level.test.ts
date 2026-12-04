/** @jest-environment node */
import { LevelFileMother, type LevelFile } from '../support/mothers/level-file-mother';
import { LevelFileStartTestingApi } from '../support/testing-api/game/level-file-start-testing-api';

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
      const api = await startOf(LevelFileMother.sortWith('source', { seed, colors }));

      api.thenTheTrayOffersThreeStacksOfAtMostRuns(colors.length);
    },
  );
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
