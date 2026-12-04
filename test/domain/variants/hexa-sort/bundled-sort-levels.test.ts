/** @jest-environment node */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { repoRoot } from '../../../support/run-tool';

// The bundled Sort levels (issue #167, APP-FR-05, A4). Each file follows the shared level format
// of hexablock-api `docs/level-format.md`. The test reads every file of the folder,
// so a new level file joins the test with no change here.
// Since #354 the folder also holds levels on the square and on the triangle.

const folder = path.join(repoRoot, 'src/adapters/levels/sort');

// The figures of the bundled levels: the prefix of the level ids of each figure and the least
// count of levels on it. APP-FR-05 asks for 10 Sort levels, and the hexagon holds them.
// The square and the triangle hold 3 levels each (decision of #354).
const FIGURES: readonly {
  readonly topology: string;
  readonly prefix: string;
  readonly least: number;
}[] = [
  { topology: 'hex', prefix: 'sort-', least: 10 },
  { topology: 'square', prefix: 'sort-square-', least: 3 },
  { topology: 'triangle', prefix: 'sort-triangle-', least: 3 },
];

// The fields of the level file that the test reads, as the file writes them.
type LevelFile = {
  levelId: string;
  order: number;
  topology: string;
};

// Every bundled Sort level file, by its file name, in the order of the names.
function bundledFiles(): [string, LevelFile][] {
  return readdirSync(folder)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((name) => [name, JSON.parse(readFileSync(path.join(folder, name), 'utf8')) as LevelFile]);
}

// The topology of each bundled file, once each, in the order of the names.
const topologiesOf = (files: [string, LevelFile][]) => [
  ...new Set(files.map(([, file]) => file.topology)),
];

describe('bundled Sort levels', () => {
  // Each figure numbers its levels from 1, and the id of a level names its figure (#354).
  // So a new level of one figure moves no id of another figure: an id is the key of a saved
  // result (classes.md decision 57). The test groups the files by `topology`, so an id
  // whose prefix names another figure fails it.
  it('should_number_the_levels_of_each_figure_from_one_in_the_order_of_their_ids_when_the_folder_is_read', () => {
    const files = bundledFiles();

    expect(topologiesOf(files)).toEqual(FIGURES.map(({ topology }) => topology));
    for (const { topology, prefix, least } of FIGURES) {
      const group = files.filter(([, file]) => file.topology === topology);
      expect([topology, group.length >= least]).toEqual([topology, true]);
      expect(group.map(([name, file]) => [name, file.levelId, file.order])).toEqual(
        group.map((_, index) => {
          const id = `${prefix}${String(index + 1).padStart(2, '0')}`;
          return [`${id}.json`, id, index + 1];
        }),
      );
    }
  });
});
