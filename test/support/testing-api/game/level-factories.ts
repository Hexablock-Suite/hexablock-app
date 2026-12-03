import type { Clock } from '../../../../src/domain/engine/turn/clock';
import { HexGeometry } from '../../../../src/domain/engine/geometry/hex-geometry';
import { FitSectionReader } from '../../../../src/adapters/fit-section-reader';
import { levelDefinitionOf } from '../../../../src/adapters/level-file-section';
import { SortSectionReader } from '../../../../src/adapters/sort-section-reader';
import { FitFactory } from '../../../../src/domain/variants/hexa-fit/fit-factory';
import { FitLevelBuilder } from '../../../../src/domain/variants/hexa-fit/fit-level-builder';
import { SortFactory } from '../../../../src/domain/variants/hexa-sort/sort-factory';
import { SortLevelBuilder } from '../../../../src/domain/variants/hexa-sort/sort-level-builder';
import { ManualClock } from '../../engine/manual-clock';
import type { LevelFile } from '../../mothers/level-file-mother';

// The Fit factory and the Sort factory of one level file, built with the level builder.
export function fitFactoryOf(file: LevelFile, clock: Clock = new ManualClock()) {
  const geometry = new HexGeometry();
  return new FitFactory(
    geometry,
    levelDefinitionOf(file).buildWith(
      new FitLevelBuilder(geometry),
      new FitSectionReader(geometry),
    ),
    clock,
  );
}

export function sortFactoryOf(file: LevelFile) {
  const geometry = new HexGeometry();
  return new SortFactory(
    geometry,
    levelDefinitionOf(file).buildWith(new SortLevelBuilder(geometry), new SortSectionReader()),
    new ManualClock(),
  );
}
