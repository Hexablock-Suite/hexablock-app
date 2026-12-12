/** @jest-environment node */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { BundledLevelRepository } from '../../src/adapters/bundled-level-repository';
import { Outcome } from '../../src/domain/engine/events/outcome';
import { GameId } from '../../src/domain/shared/game-id';
import { Moves } from '../../src/domain/shared/moves';
import { delivered } from '../support/engine/value-receiver';
import { repoRoot } from '../support/run-tool';
import { type FitWitnessFile, witnessPlay } from '../support/variants/hexa-fit/fit-witness';

// A check of the data of the bundled level files. It tests no rule: the rule tests use invented
// levels. It reads every file of each folder, so a new level file joins it with no change here.

type LevelFile = { levelId: string; order: number; topology: string };

// The figures of the levels of each game: the prefix of the level ids of the figure
// and the least count of its levels. The hexagon holds the levels that the statement asks for.
// The square and the triangle hold 3 levels each (decision of #354).
const GAMES = [
  {
    game: 'fit',
    figures: [
      { topology: 'hex', prefix: 'fit-', least: 15 },
      { topology: 'square', prefix: 'fit-square-', least: 3 },
      { topology: 'triangle', prefix: 'fit-triangle-', least: 3 },
    ],
  },
  {
    game: 'sort',
    figures: [
      { topology: 'hex', prefix: 'sort-', least: 10 },
      { topology: 'square', prefix: 'sort-square-', least: 3 },
      { topology: 'triangle', prefix: 'sort-triangle-', least: 3 },
    ],
  },
];

// Every bundled level file of `game`, with its file name, in the order of the names.
function bundledFiles<TFile extends LevelFile>(game: string): { name: string; file: TFile }[] {
  const folder = path.join(repoRoot, 'src/adapters/levels', game);
  return readdirSync(folder)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((name) => ({
      name,
      file: JSON.parse(readFileSync(path.join(folder, name), 'utf8')) as TFile,
    }));
}

describe('the bundled level files', () => {
  it.each(GAMES)(
    'should_hold_the_agreed_count_of_levels_of_each_figure_when_the_files_of_a_game_are_read',
    ({ game, figures }) => {
      const files = bundledFiles(game);
      const countOf = (topology: string) =>
        files.filter(({ file }) => file.topology === topology).length;

      expect(figures.filter(({ topology, least }) => countOf(topology) < least)).toEqual([]);
    },
  );

  // The id of a level is the key of a saved result (classes.md decision 57). Each figure numbers
  // its own levels (#354), so a new level of one figure moves no id of another figure.
  it.each(GAMES)(
    'should_number_the_levels_of_each_figure_from_one_when_the_files_of_a_game_are_read',
    ({ game, figures }) => {
      const files = bundledFiles(game);

      const numbered = figures.flatMap(({ topology, prefix }) =>
        files
          .filter(({ file }) => file.topology === topology)
          .map((_, index) => {
            const levelId = `${prefix}${String(index + 1).padStart(2, '0')}`;
            return { name: `${levelId}.json`, topology, levelId, order: index + 1 };
          }),
      );
      expect(
        files.map(({ name, file: { topology, levelId, order } }) => ({
          name,
          topology,
          levelId,
          order,
        })),
      ).toEqual(numbered);
    },
  );

  // `BundledLevelRepository` imports each level file by hand (#581).
  it.each(GAMES)(
    'should_give_every_level_file_when_the_bundled_repository_lists_a_game',
    async ({ game }) => {
      const levels = await new BundledLevelRepository().list(GameId.of(`hexa-${game}`));

      expect(levels.map((level) => delivered(level.levelId())).sort()).toEqual(
        bundledFiles(game)
          .map(({ file }) => file.levelId)
          .sort(),
      );
    },
  );

  it('should_win_each_fit_level_with_its_last_move_when_the_witness_of_its_file_is_played', () => {
    const files = bundledFiles<LevelFile & FitWitnessFile>('fit');

    expect(files.map(({ name, file }) => [name, witnessPlay(file)])).toEqual(
      files.map(({ name, file: { section } }) => [
        name,
        {
          outcomes: [...section.witness.slice(1).map(() => Outcome.playing), Outcome.victory],
          moves: Moves.of(section.witness.length),
        },
      ]),
    );
  });
});
