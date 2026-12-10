import type { Color } from '../../engine/color';
import type { GeometryFactory } from '../../engine/geometry/geometry-factory';
import type { TopologyId } from '../../shared/topology-id';
import type { ILevelBuilder } from '../../progress/level-builder';
import type { RegionSize } from '../../engine/geometry/region-size';
import type { Seed } from '../../engine/random/seed';
import type { ColorStack } from './color-stack';
import type { GoalCount } from './goal-count';
import { SortLevel } from './sort-level';
import type { SortStarThreshold } from './sort-stars';

// The piece source of a level, as domain classes (A4): a seed with the colors
// that a draw picks from, or the stacks in the order of the level.
export type SortLevelSource =
  | { readonly seed: Seed; readonly colors: readonly [Color, ...Color[]] }
  | { readonly stacks: readonly ColorStack[] };

// Concrete Builder (statement §3.3, classes.md decision 15, D9): it builds a `SortLevel`
// step by step, with one public step for each part of the level: `withTopology()`,
// `withBoardSize()`, `withGoals()`, `withSource()` and `withStars()`.
// `LevelDefinition` directs it, and the section reader of Sort in layer 3 reads each part of
// a level file into the domain values of these steps (issue #525).
// The builder holds the `GeometryFactory` that it receives (classes.md decision 17).
// `withTopology()` refuses a topology of another family, because the topology of the level
// says which board the size gives.
// `build()` creates the level through `SortLevel.seeded()` or `SortLevel.fixed()`, so the level
// checks its own data (classes.md decision 47). Then `SortLevel.withStars()` gives it
// its thresholds.
// The builder never reads a file (classes.md decision 24).
export class SortLevelBuilder<TCoord> implements ILevelBuilder<SortLevel> {
  private topology: TopologyId | undefined;
  private size: RegionSize | undefined;
  private goalsNeeded: GoalCount | undefined;
  private source: SortLevelSource | undefined;
  private stars: readonly SortStarThreshold[] | undefined;

  constructor(private readonly geometry: GeometryFactory<TCoord>) {}

  // The error carries the topology and the geometry as its `cause`.
  withTopology(topology: TopologyId): SortLevelBuilder<TCoord> {
    if (!this.geometry.isOfFamily(topology)) {
      throw new RangeError('A Sort level builder cannot build the board of another topology.', {
        cause: { topology, geometry: this.geometry },
      });
    }
    this.topology = topology;
    return this;
  }

  // The size of the board region of the level.
  withBoardSize(size: RegionSize): SortLevelBuilder<TCoord> {
    this.size = size;
    return this;
  }

  // The count of stacks that the player clears to win.
  withGoals(goals: GoalCount): SortLevelBuilder<TCoord> {
    this.goalsNeeded = goals;
    return this;
  }

  // The piece source of the level.
  withSource(source: SortLevelSource): SortLevelBuilder<TCoord> {
    this.source = source;
    return this;
  }

  // The thresholds of the stars, from the first star up.
  withStars(stars: readonly SortStarThreshold[]): SortLevelBuilder<TCoord> {
    this.stars = stars;
    return this;
  }

  // A builder with no topology or with a missing part throws a RangeError.
  build(): SortLevel {
    const { topology, size, goalsNeeded, source, stars } = this;
    if (
      topology === undefined ||
      size === undefined ||
      goalsNeeded === undefined ||
      source === undefined ||
      stars === undefined
    ) {
      throw new RangeError('A Sort level builder needs a topology and a section.');
    }
    const level =
      'stacks' in source
        ? SortLevel.fixed(size, goalsNeeded, source.stacks)
        : SortLevel.seeded(size, goalsNeeded, source.seed, source.colors);
    return level.withStars(stars);
  }
}
