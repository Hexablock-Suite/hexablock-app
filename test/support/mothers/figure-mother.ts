import { TopologyId } from '../../../src/domain/shared/topology-id';

// The figures of a board: the hexagon, the square and the triangle (issue #811).
// A case names a figure through this mother, so it imports no class of `src/domain/`.
export type Figure = TopologyId;

const EVERY: readonly Figure[] = [TopologyId.hex, TopologyId.square, TopologyId.triangle];

export const FigureMother = {
  hex: (): Figure => TopologyId.hex,
  square: (): Figure => TopologyId.square,
  triangle: (): Figure => TopologyId.triangle,
  // The three figures, in the order hexagon, square, triangle.
  every: (): Figure[] => [...EVERY],
};
