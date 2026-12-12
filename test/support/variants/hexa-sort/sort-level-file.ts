// The complete Sort example of the shared level format (hexablock-api `docs/level-format.md`).
// The format document names its examples as the fixtures of the level tests of both repositories.
// The bundled level `sort-01` held the same data until #553. Now no bundled Sort level uses a
// seed, so this file is the seeded level of the tests. It exists only in test/.
// Each call gives a new object, so a test can break one part and keep the others.
export function sortLevelFile() {
  return {
    gameId: 'hexa-sort',
    levelId: 'sort-01',
    order: 1,
    version: 1,
    topology: 'hex',
    section: {
      radius: 2,
      goals: 3,
      source: { seed: 20261115, colors: ['red', 'green', 'blue'] },
      stars: [{ maxMoves: 40 }, { maxMoves: 30 }, { maxMoves: 20 }],
    },
  };
}

// A Sort level with a fixed list of five stacks and one goal on the region of the radius 2.
// The bundled levels `sort-02`, `sort-square-01` and `sort-triangle-01` hold the same section.
// It exists only in test/, so a change of a bundled file changes no test that uses it
// (issue #639).
export function fixedSortLevelFile(level: { levelId: string; order: number; topology: string }) {
  return {
    gameId: 'hexa-sort',
    levelId: level.levelId,
    order: level.order,
    version: 1,
    topology: level.topology,
    section: {
      radius: 2,
      goals: 1,
      source: {
        stacks: [
          ['red', 'red', 'red', 'red'],
          ['blue', 'blue', 'red', 'red', 'red'],
          ['green', 'red', 'red', 'red'],
          ['green', 'green'],
          ['blue', 'blue'],
        ],
      },
      stars: [{ maxMoves: 5 }, { maxMoves: 4 }, { maxMoves: 3 }],
    },
  };
}

// The fixed source of the same document: it writes the stacks in place of the seed and the colors.
// Each stack lists its tiles from the bottom tile to the top tile.
export function sortFixedSource() {
  return {
    stacks: [['red', 'red', 'blue'], ['green'], ['blue', 'green']],
  };
}
