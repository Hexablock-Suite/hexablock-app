import { HexGeometry } from '../../../../src/domain/engine/geometry/hex-geometry';
import type { LevelDefinition } from '../../../../src/domain/progress/level-definition';
import type { IProgressModel } from '../../../../src/domain/progress/progress-model';
import { FitFactory } from '../../../../src/domain/variants/hexa-fit/fit-factory';
import { FitLevelBuilder } from '../../../../src/domain/variants/hexa-fit/fit-level-builder';
import { SortFactory } from '../../../../src/domain/variants/hexa-sort/sort-factory';
import { SortLevelBuilder } from '../../../../src/domain/variants/hexa-sort/sort-level-builder';
import { ManualClock } from '../../engine/manual-clock';
import { levelDefinitionOf } from '../../../../src/adapters/level-file-section';
import { FitSectionReader } from '../../../../src/adapters/fit-section-reader';
import { SortSectionReader } from '../../../../src/adapters/sort-section-reader';
import { fitLevels, sortLevels } from '../game/level-variants';

// The progress models of the levels of the hexagon (issue #495). The factory of a level gives its
// model, so the model counts the stars with the thresholds of the level. The clock is a
// double, so the models are built here and not in a test.

export type LevelFile = Parameters<typeof levelDefinitionOf>[0];

const geometry = new HexGeometry();

// The progress model of the Fit level `file`, as the level variant gives it.
export const fitModelOfFile = (file: LevelFile): IProgressModel =>
  fitLevels(geometry, new ManualClock()).factoryOf(levelDefinitionOf(file)).createProgressModel();

// The progress model of the Sort level `file`, as the level variant gives it.
export const sortModelOfFile = (file: LevelFile): IProgressModel =>
  sortLevels(geometry, new ManualClock()).factoryOf(levelDefinitionOf(file)).createProgressModel();

// The progress model of the Fit level of `definition`, from a new factory.
export const fitModelOf = (definition: LevelDefinition): IProgressModel =>
  new FitFactory(
    geometry,
    definition.buildWith(new FitLevelBuilder(geometry), new FitSectionReader(geometry)),
    new ManualClock(),
  ).createProgressModel();

// The progress model of the Sort level of `definition`, from a new factory.
export const sortModelOf = (definition: LevelDefinition): IProgressModel =>
  new SortFactory(
    geometry,
    definition.buildWith(new SortLevelBuilder(geometry), new SortSectionReader()),
    new ManualClock(),
  ).createProgressModel();
