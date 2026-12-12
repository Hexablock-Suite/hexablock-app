import { FitSectionReader } from '../../../../src/adapters/fit-section-reader';
import { levelDefinitionOf } from '../../../../src/adapters/level-file-section';
import type { Outcome } from '../../../../src/domain/engine/events/outcome';
import { Turns } from '../../../../src/domain/engine/geometry/turns';
import type { Moves } from '../../../../src/domain/shared/moves';
import { FitFactory } from '../../../../src/domain/variants/hexa-fit/fit-factory';
import { FitLevelBuilder } from '../../../../src/domain/variants/hexa-fit/fit-level-builder';
import { PlaceFitPiece } from '../../../../src/domain/variants/hexa-fit/fit-move';
import { PieceId } from '../../../../src/domain/variants/hexa-fit/piece-id';
import { withGeometryOf } from '../../engine/geometry-of';
import { ManualClock } from '../../engine/manual-clock';
import { playMove } from '../../engine/play-move';
import { startVariant } from '../../engine/variant-game';

// The fields of a Fit level file that the play of its witness reads.
export type FitWitnessFile = {
  levelId: string;
  order: number;
  version: number;
  topology: string;
  section: { witness: { piece: string; rotation: number; at: number[] }[] };
};

// Builds the level of `file` on the geometry of its figure and plays its witness on the real game.
// Each move turns a piece by the rotation of its entry and puts it at the cell of the entry.
// It gives the outcome of each move and the move count after the last one.
export function witnessPlay(file: FitWitnessFile): { outcomes: Outcome[]; moves: Moves } {
  return withGeometryOf(file.topology, {
    use: (geometry) => {
      const level = levelDefinitionOf(file).buildWith(
        new FitLevelBuilder(geometry),
        new FitSectionReader(geometry),
      );
      const { engine } = startVariant(new FitFactory(geometry, level, new ManualClock()));
      const outcomes = file.section.witness.map(({ piece, rotation, at }) =>
        playMove(
          engine,
          new PlaceFitPiece(PieceId.of(piece), Turns.of(rotation), geometry.createCoord(at)),
        ),
      );
      return { outcomes, moves: engine.snapshot().moveCount() };
    },
  });
}
