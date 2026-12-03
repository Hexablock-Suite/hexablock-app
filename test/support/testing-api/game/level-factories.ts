import type { Clock } from '../../../../src/domain/engine/turn/clock';
import { HexGeometry } from '../../../../src/domain/engine/geometry/hex-geometry';
import { LevelDefinition } from '../../../../src/domain/progress/level-definition';
import { FitFactory } from '../../../../src/domain/variants/hexa-fit/fit-factory';
import { FitLevelBuilder } from '../../../../src/domain/variants/hexa-fit/fit-level-builder';
import { SortFactory } from '../../../../src/domain/variants/hexa-sort/sort-factory';
import { SortLevelBuilder } from '../../../../src/domain/variants/hexa-sort/sort-level-builder';
import { ManualClock } from '../../engine/manual-clock';
import { seededRandom } from '../../engine/step-random';
import type { LevelFile } from '../../mothers/level-file-mother';

// The Fit factory and the Sort factory of one level file, built with the level builder.
export function fitFactoryOf(file: LevelFile, clock: Clock = new ManualClock()) {
  const geometry = new HexGeometry();
  return new FitFactory(
    geometry,
    LevelDefinition.of(file).buildWith(new FitLevelBuilder(geometry)),
    clock,
  );
}

export function sortFactoryOf(file: LevelFile) {
  const geometry = new HexGeometry();
  return new SortFactory(
    geometry,
    LevelDefinition.of(file).buildWith(new SortLevelBuilder(geometry)),
    seededRandom(1),
    new ManualClock(),
  );
}
