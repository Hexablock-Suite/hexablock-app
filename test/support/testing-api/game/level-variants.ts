import { FitSectionReader } from '../../../../src/adapters/fit-section-reader';
import { SortSectionReader } from '../../../../src/adapters/sort-section-reader';
import type { GeometryFactory } from '../../../../src/domain/engine/geometry/geometry-factory';
import type { Clock } from '../../../../src/domain/engine/turn/clock';
import { fitLevelVariant } from '../../../../src/domain/variants/hexa-fit/fit-level-variant';
import { sortLevelVariant } from '../../../../src/domain/variants/hexa-sort/sort-level-variant';

// The level variants of Fit and Sort on `geometry`, each one with the section reader of its
// game, as the composition root pairs them.
export const fitLevels = <TCoord>(geometry: GeometryFactory<TCoord>, clock: Clock) =>
  fitLevelVariant(geometry, clock, new FitSectionReader(geometry));

export const sortLevels = <TCoord>(geometry: GeometryFactory<TCoord>, clock: Clock) =>
  sortLevelVariant(geometry, clock, new SortSectionReader<TCoord>());
