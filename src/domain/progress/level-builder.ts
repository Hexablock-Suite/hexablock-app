import type { TopologyId } from '../shared/topology-id';

// Builder (statement §3.3, classes.md decision 15, D9): it builds the level of one game
// step by step. Each step returns the builder, and only `build()` returns the level.
// This interface holds the steps that every level has. Each concrete builder adds one public
// step for each part of the level of its game, such as `withFigure()` of `FitLevelBuilder`.
// Each step takes domain values, so no builder knows the format of a level file (issue #525).
// `LevelDefinition` directs the builder: first the topology, then the parts, then `build()`.
// A level builder holds a `GeometryFactory` (classes.md decision 17), and it refuses
// a topology of another family.
// The builder never reads a file (classes.md decision 24).
export interface ILevelBuilder<TLevel> {
  withTopology(topology: TopologyId): ILevelBuilder<TLevel>;
  build(): TLevel;
}
