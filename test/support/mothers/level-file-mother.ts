import fit01 from '../../../src/adapters/levels/fit/fit-01.json';
import fit02 from '../../../src/adapters/levels/fit/fit-02.json';
import fit03 from '../../../src/adapters/levels/fit/fit-03.json';
import fitSquare01 from '../../../src/adapters/levels/fit/fit-square-01.json';
import fitTriangle01 from '../../../src/adapters/levels/fit/fit-triangle-01.json';
import sort01 from '../../../src/adapters/levels/sort/sort-01.json';
import sort02 from '../../../src/adapters/levels/sort/sort-02.json';
import type { GeometryFactory } from '../../../src/domain/engine/geometry/geometry-factory';
import { HexGeometry } from '../../../src/domain/engine/geometry/hex-geometry';
import { SquareGeometry } from '../../../src/domain/engine/geometry/square-geometry';
import { TriangleGeometry } from '../../../src/domain/engine/geometry/triangle-geometry';
import { TopologyId } from '../../../src/domain/shared/topology-id';
import { fitLevelFile, squareFitLevelFile } from '../variants/hexa-fit/fit-level-file';
import { sortLevelFile } from '../variants/hexa-sort/sort-level-file';
import { LevelMother } from './level-mother';
import { levelDefinitionOf } from '../../../src/adapters/level-file-section';

// The data of one level file of the shared format.
export type LevelFile = Parameters<typeof levelDefinitionOf>[0];

// The figure of a Fit game: its geometry, its topology and the bundled level that the root
// registers for it.
export interface FitFigure {
  readonly geometry: GeometryFactory<unknown>;
  readonly topology: TopologyId;
  readonly registered: LevelFile;
}

const HEX_FIGURE: FitFigure = {
  geometry: new HexGeometry(),
  topology: TopologyId.hex,
  registered: fit01,
};
const SQUARE_FIGURE: FitFigure = {
  geometry: new SquareGeometry(),
  topology: TopologyId.square,
  registered: fitSquare01,
};
const TRIANGLE_FIGURE: FitFigure = {
  geometry: new TriangleGeometry(),
  topology: TopologyId.triangle,
  registered: fitTriangle01,
};

// Level files of Fit and Sort for the tests of a start (issue #495). The bundled files come as
// they are. A changed file is a new copy.
export const LevelFileMother = {
  fit01: () => fit01,
  fit02: () => fit02,
  fit03: () => fit03,
  fitSquare01: () => fitSquare01,
  // A newer copy of `fit-01` with stricter star limits: a play of 3 or more moves wins no star.
  newerFit01WithStricterStars: () => ({
    ...LevelMother.withSectionField(fit01, 'stars', [
      { maxMoves: 2, maxElapsedMs: 30000 },
      { maxMoves: 2, maxElapsedMs: 20000 },
      { maxMoves: 1, maxElapsedMs: 10000 },
    ]),
    version: 2,
  }),
  // A newer copy of `fit-01` with the figure and the pieces of `fit-02`.
  newerFit01WithAnotherFigure: () => ({ ...fit01, version: 2, section: fit02.section }),
  // `fit-01` with the keys of its section, at every depth, in the reverse order.
  fit01WithReorderedKeys: () => ({
    ...fit01,
    section: LevelMother.inReverseKeyOrder(fit01.section),
  }),
  // `fit-01` with one other value in its section, and the same common part.
  fit01WithAnotherStarLimit: () =>
    LevelMother.withSectionField(fit01, 'stars', [
      { maxMoves: 13, maxElapsedMs: 120000 },
      ...fit01.section.stars.slice(1),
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
  squareFit: () => squareFitLevelFile(),
  // One field of the section of `fitLevelFile()` set to `value`.
  fitWith: (field: string, value: unknown): LevelFile =>
    LevelMother.withSectionField(fitLevelFile(), field, value),
  // `fitWith()` on the first bundled level of `figure`.
  bundledFitWith: (figure: FitFigure, field: string, value: unknown): LevelFile =>
    LevelMother.withSectionField(
      figure.registered as LevelFile & { section: object },
      field,
      value,
    ),
  // One field of the section of `sortLevelFile()` set to `value`.
  sortWith: (field: string, value: unknown): LevelFile =>
    LevelMother.withSectionField(sortLevelFile(), field, value),
};
