// The bundled files of this mother serve the tests whose rule is about the bundled levels.
import fit01 from '../../../src/adapters/levels/fit/fit-01.json';
import fit02 from '../../../src/adapters/levels/fit/fit-02.json';
import fit03 from '../../../src/adapters/levels/fit/fit-03.json';
import fitSquare01 from '../../../src/adapters/levels/fit/fit-square-01.json';
import sort01 from '../../../src/adapters/levels/sort/sort-01.json';
import sort02 from '../../../src/adapters/levels/sort/sort-02.json';
import type { GeometryFactory } from '../../../src/domain/engine/geometry/geometry-factory';
import { HexGeometry } from '../../../src/domain/engine/geometry/hex-geometry';
import { SquareGeometry } from '../../../src/domain/engine/geometry/square-geometry';
import { TriangleGeometry } from '../../../src/domain/engine/geometry/triangle-geometry';
import { TopologyId } from '../../../src/domain/shared/topology-id';
import {
  fitLevelFile,
  secondFitLevelFile,
  squareFitLevelFile,
  triangleFitLevelFile,
} from '../variants/hexa-fit/fit-level-file';
import { fixedSortLevelFile, sortLevelFile } from '../variants/hexa-sort/sort-level-file';
import { LevelMother } from './level-mother';
import { levelDefinitionOf } from '../../../src/adapters/level-file-section';

// The data of one level file of the shared format.
export type LevelFile = Parameters<typeof levelDefinitionOf>[0];

// The figure of a Fit game: its geometry, its topology and the invented level that a start with
// no level id plays, as the root registers a level for each figure (#639).
export interface FitFigure {
  readonly geometry: GeometryFactory<unknown>;
  readonly topology: TopologyId;
  readonly registered: LevelFile;
}

// A Fit level with the figure and the pieces of `fitLevelFile()` under another id, order and
// figure.
const fitCopy = (levelId: string, order: number, topology = 'hex') => ({
  ...fitLevelFile(),
  levelId,
  order,
  topology,
});

const HEX_FIGURE: FitFigure = {
  geometry: new HexGeometry(),
  topology: TopologyId.hex,
  registered: fitLevelFile(),
};
const SQUARE_FIGURE: FitFigure = {
  geometry: new SquareGeometry(),
  topology: TopologyId.square,
  registered: fitCopy('fit-square-01', 1, 'square'),
};
const TRIANGLE_FIGURE: FitFigure = {
  geometry: new TriangleGeometry(),
  topology: TopologyId.triangle,
  registered: triangleFitLevelFile(),
};

// A Sort level of the hexagon with the stacks of `fixedSortLevelFile()`. Its first star needs
// 4 moves, its second 3 and its third 2.
const sortCopy = (levelId: string, order: number) =>
  LevelMother.withSectionField(fixedSortLevelFile({ levelId, order, topology: 'hex' }), 'stars', [
    { maxMoves: 4 },
    { maxMoves: 3 },
    { maxMoves: 2 },
  ]);

// Star limits under which a play of 3 or more moves wins no star.
const STRICTER_STARS = [
  { maxMoves: 2, maxElapsedMs: 30000 },
  { maxMoves: 2, maxElapsedMs: 20000 },
  { maxMoves: 1, maxElapsedMs: 10000 },
];

// Level files of Fit and Sort for the tests of a start (issue #495). The bundled files come as
// they are. A changed file is a new copy. The files of `invented...` and the copies of
// `fitLevelFile()` exist only in test/ (issue #639).
export const LevelFileMother = {
  fit01: () => fit01,
  fit02: () => fit02,
  fit03: () => fit03,
  fitSquare01: () => fitSquare01,
  // A copy of `file` with a version above the version of every bundled level. The higher version wins
  // (DS-11), so a root whose backend gives the copy plays it in place of the bundled level.
  newerThanBundled: <TFile extends { readonly version: number }>(file: TFile): TFile => ({
    ...file,
    version: 1_000,
  }),
  // A newer copy of the bundled `fit-01` with stricter star limits: a play of 3 or more moves wins
  // no star. A test of the root replaces the bundled copy with it, so it keeps the bundled data.
  newerFit01WithStricterStars: () => ({
    ...LevelMother.withSectionField(fit01, 'stars', STRICTER_STARS),
    version: 2,
  }),
  // The same newer copy of the invented `fit-01` of `fitLevelFile()`.
  newerInventedFit01WithStricterStars: () => ({
    ...LevelMother.withSectionField(fitLevelFile(), 'stars', STRICTER_STARS),
    version: 2,
  }),
  // A newer copy of the invented `fit-01` with the figure and the pieces of `secondFit()`.
  newerFit01WithAnotherFigure: () => ({
    ...fitLevelFile(),
    version: 2,
    section: secondFitLevelFile().section,
  }),
  // The invented `fit-01` with the keys of its section, at every depth, in the reverse order.
  fit01WithReorderedKeys: () => ({
    ...fitLevelFile(),
    section: LevelMother.inReverseKeyOrder(fitLevelFile().section),
  }),
  // The invented `fit-01` with one other value in its section, and the same common part.
  fit01WithAnotherStarLimit: () =>
    LevelMother.withSectionField(fitLevelFile(), 'stars', [
      { maxMoves: 13, maxElapsedMs: 120000 },
      ...fitLevelFile().section.stars.slice(1),
    ]),
  sort01: () => sort01,
  sort02: () => sort02,
  // A Sort level on the hexagon with a fixed list of stacks. By default it needs one cleared
  // stack, on the region of the radius 2, and its order comes after the bundled Sort levels.
  fixedSort: (level: {
    levelId: string;
    stacks: readonly (readonly string[])[];
    order?: number;
    version?: number;
    goals?: number;
    radius?: number;
  }): LevelFile & { gameId: string } => ({
    gameId: 'hexa-sort',
    levelId: level.levelId,
    order: level.order ?? 11,
    version: level.version ?? 1,
    topology: 'hex',
    section: {
      radius: level.radius ?? 2,
      goals: level.goals ?? 1,
      source: { stacks: level.stacks },
      stars: [{ maxMoves: 30 }, { maxMoves: 20 }, { maxMoves: 10 }],
    },
  }),
  // The seeded level of `sortLevelFile()` as a Sort level of the backend after the bundled ones.
  seededSort: (levelId: string): LevelFile & { gameId: string } => ({
    ...sortLevelFile(),
    levelId,
    order: 11,
  }),
  // The ids of the bundled Sort levels of the hexagon.
  bundledSortIds: (): string[] =>
    Array.from({ length: 10 }, (_, index) => `sort-${String(index + 1).padStart(2, '0')}`),
  hexFigure: (): FitFigure => HEX_FIGURE,
  squareFigure: (): FitFigure => SQUARE_FIGURE,
  triangleFigure: (): FitFigure => TRIANGLE_FIGURE,
  fit: () => fitLevelFile(),
  // The second invented Fit level of the hexagon: a figure of 7 cells.
  secondFit: () => secondFitLevelFile(),
  squareFit: () => squareFitLevelFile(),
  // Invented level files of Fit and Sort on every figure, in place of the bundled files.
  // A test whose rule is not about the bundled levels lists these, so a new or changed bundled
  // level changes none of its lists. Fit has three levels on the hexagon and on the square, and
  // one on the triangle. Sort has three levels on the hexagon, and one on the square and on the
  // triangle. Each Fit level of the hexagon and of the square has a figure of 6 cells, except
  // `fit-02`, which has 7.
  inventedLevels: (): (LevelFile & { gameId: string })[] => [
    fitLevelFile(),
    secondFitLevelFile(),
    fitCopy('fit-03', 3),
    fitCopy('fit-square-01', 1, 'square'),
    fitCopy('fit-square-02', 2, 'square'),
    fitCopy('fit-square-03', 3, 'square'),
    triangleFitLevelFile(),
    sortCopy('sort-01', 1),
    sortCopy('sort-02', 2),
    sortCopy('sort-03', 3),
    fixedSortLevelFile({ levelId: 'sort-square-01', order: 1, topology: 'square' }),
    fixedSortLevelFile({ levelId: 'sort-triangle-01', order: 1, topology: 'triangle' }),
  ],
  // The invented level of `levelId`.
  invented: (levelId: string): LevelFile & { gameId: string } => {
    const found = LevelFileMother.inventedLevels().find((file) => file.levelId === levelId);
    if (found === undefined) throw new RangeError(`No invented level has the id ${levelId}.`);
    return found;
  },
  // The ids of the invented levels of `gameId` on `topology`, in their order.
  inventedIds: (gameId: string, topology = 'hex'): string[] =>
    LevelFileMother.inventedLevels()
      .filter((file) => file.gameId === gameId && file.topology === topology)
      .map((file) => file.levelId),
  // One field of the section of `fitLevelFile()` set to `value`.
  fitWith: (field: string, value: unknown): LevelFile =>
    LevelMother.withSectionField(fitLevelFile(), field, value),
  // `fitWith()` on the invented level of `figure`.
  figureFitWith: (figure: FitFigure, field: string, value: unknown): LevelFile =>
    LevelMother.withSectionField(
      figure.registered as LevelFile & { section: object },
      field,
      value,
    ),
  // One field of the section of `sortLevelFile()` set to `value`.
  sortWith: (field: string, value: unknown): LevelFile =>
    LevelMother.withSectionField(sortLevelFile(), field, value),
};
