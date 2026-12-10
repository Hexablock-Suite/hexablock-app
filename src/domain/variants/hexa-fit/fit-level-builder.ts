import { CoordKey } from '../../engine/geometry/coord-key';
import { CoordKeyMap } from '../../engine/geometry/coord-key-map';
import type { BoardShape } from '../../engine/geometry/board-shape';
import type { GeometryFactory } from '../../engine/geometry/geometry-factory';
import type { TopologyId } from '../../shared/topology-id';
import type { ILevelBuilder } from '../../progress/level-builder';
import type { Piece } from '../../engine/board/piece';
import type { Turns } from '../../engine/geometry/turns';
import { FitLevel } from './fit-level';
import type { FitStarThreshold } from './fit-stars';
import type { PieceId } from './piece-id';

const UNEQUAL_AREA = 'The pieces of a Fit level do not have the area of its figure.';
const INEXACT_WITNESS = 'The witness of a Fit level does not cover its figure exactly.';

// One placement of the witness of a level: the piece, its rotation and its offset (A5).
export type FitWitnessPlacement<TCoord> = readonly [piece: PieceId, rotation: Turns, at: TCoord];

// Concrete Builder (statement §3.3, classes.md decision 15, D9): it builds a `FitLevel`
// step by step, with one public step for each part of the level: `withTopology()`,
// `withFigure()`, `withPieces()`, `withWitness()` and `withStars()`.
// `LevelDefinition` directs it, and the section reader of Fit in layer 3 reads each part of
// a level file into the domain values of these steps (issue #525).
// The builder holds the `GeometryFactory` that it receives (classes.md decision 17).
// `withTopology()` refuses a topology of another family (issue #166).
// `build()` checks A5: the areas of the pieces add up to the area of the figure, and the witness
// places each piece once and covers each cell of the figure once (REQUIREMENTS.md A5).
// It creates the level through `FitLevel.of()`, so a level with two pieces of one id
// cannot exist (classes.md decision 46). The level keeps no witness: only `build()` reads it.
// The builder never reads a file (classes.md decision 24).
export class FitLevelBuilder<TCoord> implements ILevelBuilder<FitLevel<TCoord>> {
  private topology: TopologyId | undefined;
  private figure: BoardShape<TCoord> | undefined;
  private pieces: readonly Piece<PieceId, TCoord>[] | undefined;
  private witness: readonly FitWitnessPlacement<TCoord>[] | undefined;
  private stars: readonly FitStarThreshold[] | undefined;

  constructor(private readonly geometry: GeometryFactory<TCoord>) {}

  // The error carries the topology and the geometry as its `cause`.
  withTopology(topology: TopologyId): FitLevelBuilder<TCoord> {
    if (!this.geometry.isOfFamily(topology)) {
      throw new RangeError('A Fit level builder cannot read the coordinates of another topology.', {
        cause: { topology, geometry: this.geometry },
      });
    }
    this.topology = topology;
    return this;
  }

  // The figure that the pieces must cover.
  withFigure(figure: BoardShape<TCoord>): FitLevelBuilder<TCoord> {
    this.figure = figure;
    return this;
  }

  // The pieces of the tray. Each cell of a piece is relative to the origin of the piece.
  withPieces(pieces: readonly Piece<PieceId, TCoord>[]): FitLevelBuilder<TCoord> {
    this.pieces = pieces;
    return this;
  }

  // The witness of A5. Each placement turns its piece by `rotation` steps of the topology,
  // then moves it by `at`.
  withWitness(witness: readonly FitWitnessPlacement<TCoord>[]): FitLevelBuilder<TCoord> {
    this.witness = witness;
    return this;
  }

  // The thresholds of the stars, from the first star up.
  withStars(stars: readonly FitStarThreshold[]): FitLevelBuilder<TCoord> {
    this.stars = stars;
    return this;
  }

  // A builder with no topology or with a missing part throws a RangeError.
  build(): FitLevel<TCoord> {
    const { topology, figure, pieces, witness, stars } = this;
    if (
      topology === undefined ||
      figure === undefined ||
      pieces === undefined ||
      witness === undefined ||
      stars === undefined
    ) {
      throw new RangeError('A Fit level builder needs a topology and a section.');
    }
    const level = FitLevel.of(topology, figure, pieces, stars);
    this.checkWitness(figure, pieces, witness);
    return level;
  }

  // A5. The topology keys each cell, because `TCoord` has no bound (classes.md decision 16).
  // A cell that the figure lists twice counts twice, so no witness covers that figure exactly.
  private checkWitness(
    figure: BoardShape<TCoord>,
    pieces: readonly Piece<PieceId, TCoord>[],
    witness: readonly FitWitnessPlacement<TCoord>[],
  ): void {
    const topology = this.geometry.createTopology();
    const cells = figure.keys(topology);
    const area = pieces.reduce((sum, piece) => sum + piece.coveredCoordinates().length, 0);
    if (area !== cells.length) throw new RangeError(UNEQUAL_AREA);
    const placesOf = (piece: Piece<PieceId, TCoord>) =>
      witness.filter(([id]) => id.equals(piece.occupant())).length;
    const eachPieceOnce =
      witness.length === pieces.length && pieces.every((p) => placesOf(p) === 1);
    const covered = witness.flatMap(([id, rotation, at]) => {
      const piece = pieces.find((candidate) => candidate.occupant().equals(id));
      if (piece === undefined) return [];
      const placed = piece.rotated(rotation, topology).translated(at, topology);
      return placed.coveredCoordinates().map((c) => topology.key(c));
    });
    if (!eachPieceOnce || repeatsAKey(covered) || !CoordKey.sameKeys(covered, cells)) {
      throw new RangeError(INEXACT_WITNESS);
    }
  }
}

// True when the list holds two equal keys. A key compares by value, and a `Set` compares by reference, so a `Set` cannot tell.
function repeatsAKey(keys: readonly CoordKey[]): boolean {
  const seen = new CoordKeyMap<CoordKey>();
  return keys.some((key) => {
    if (seen.has(key)) return true;
    seen.set(key, key);
    return false;
  });
}
