import type { Clock } from '../../engine/turn/clock';
import type { GeometryFactory } from '../../engine/geometry/geometry-factory';
import type { LevelVariant } from '../../engine/factory/level-variant';
import type { ILevelReader } from '../../progress/level-section';
import type { ColorStack } from './color-stack';
import type { PlaceStack } from './place-stack';
import { SortFactory } from './sort-factory';
import { SortLevelBuilder } from './sort-level-builder';
import type { SortState } from './sort-state';

// The levels of Hexa Sort on the geometry `geometry`. `SortLevelBuilder` builds each level from
// the parts that `reader` reads (issue #525), and `SortFactory` takes it with the clock of its
// level timer (issue #46).
// A level file names its seed or its stacks, so its games read no draw (issue #417).
// The function lives next to the builder and the factory that it pairs, because the three
// change for the same reasons (issue #407, classes.md decision 59).
export function sortLevelVariant<TCoord>(
  geometry: GeometryFactory<TCoord>,
  clock: Clock,
  reader: ILevelReader<SortLevelBuilder<TCoord>>,
): LevelVariant<ColorStack, TCoord, PlaceStack<TCoord>, SortState<TCoord>> {
  return {
    factoryOf: (definition) =>
      new SortFactory(
        geometry,
        definition.buildWith(new SortLevelBuilder(geometry), reader),
        clock,
      ),
  };
}
