/** @jest-environment node */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { ElapsedTime } from '../../../../src/domain/shared/elapsed-time';
import type { GeometryFactory } from '../../../../src/domain/engine/geometry/geometry-factory';
import { LevelDefinition } from '../../../../src/domain/progress/level-definition';
import { Moves } from '../../../../src/domain/shared/moves';
import { Outcome } from '../../../../src/domain/engine/events/outcome';
import { Stars } from '../../../../src/domain/progress/stars';
import { Turns } from '../../../../src/domain/engine/geometry/turns';
import { FitFactory } from '../../../../src/domain/variants/hexa-fit/fit-factory';
import type { FitLevel } from '../../../../src/domain/variants/hexa-fit/fit-level';
import { FitLevelBuilder } from '../../../../src/domain/variants/hexa-fit/fit-level-builder';
import { PlaceFitPiece } from '../../../../src/domain/variants/hexa-fit/fit-move';
import { PieceId } from '../../../../src/domain/variants/hexa-fit/piece-id';
import { withGeometryOf } from '../../../support/engine/geometry-of';
import { ManualClock } from '../../../support/engine/manual-clock';
import { startVariant } from '../../../support/engine/variant-game';
import { repoRoot } from '../../../support/run-tool';
import { playMove } from '../../../support/engine/play-move';

// The bundled Fit levels (issue #166, APP-FR-05, A5). Each file follows the shared level format
// of hexablock-api `docs/level-format.md`. The test reads every file of the folder,
// so a new level file joins the test with no change here.
// Since #354 the folder also holds levels on the square and on the triangle. Each test reads
// a file through the geometry of the figure that its `topology` names.

const folder = path.join(repoRoot, 'src/adapters/levels/fit');

// The figures of the bundled levels, with the prefix of the level ids of each figure
// and the least count of levels on it. APP-FR-05 asks for 15 Fit levels, and the hexagon
// holds them. The square and the triangle hold 3 levels each (decision of #354).
const FIGURES: readonly (readonly [string, string, number])[] = [
  ['hex', 'fit-', 15],
  ['square', 'fit-square-', 3],
  ['triangle', 'fit-triangle-', 3],
];

// The fields of one witness entry, as the file writes them.
type WitnessEntry = { piece: string; rotation: number; at: number[] };
type StarEntry = { maxMoves: number; maxElapsedMs: number };
type LevelFile = {
  gameId: string;
  levelId: string;
  order: number;
  version: number;
  topology: string;
  section: { witness: WitnessEntry[]; stars: StarEntry[] } & Record<string, unknown>;
};

// Every bundled Fit level file, by its file name, in the order of the names.
function bundledFiles(): [string, LevelFile][] {
  return readdirSync(folder)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((name) => [name, JSON.parse(readFileSync(path.join(folder, name), 'utf8')) as LevelFile]);
}

function built<TCoord>(file: LevelFile, geometry: GeometryFactory<TCoord>): FitLevel<TCoord> {
  return LevelDefinition.of(file).buildWith(new FitLevelBuilder(geometry));
}

// The place move of each witness entry: the piece turns, and then it moves by `at`.
function witnessMoves<TCoord>(
  file: LevelFile,
  geometry: GeometryFactory<TCoord>,
): PlaceFitPiece<TCoord>[] {
  return file.section.witness.map(
    (entry) =>
      new PlaceFitPiece(
        PieceId.of(entry.piece),
        Turns.of(entry.rotation),
        geometry.createCoord(entry.at),
      ),
  );
}

// The outcomes of the witness of `file`, played by the real Fit rules on the geometry of its
// figure, and the stars of a play of the witness that ends at the time limit of the last star.
function witnessPlay(file: LevelFile): { outcomes: Outcome[]; moves: Moves; stars: Stars } {
  return withGeometryOf(file.topology, {
    use: (geometry) => {
      const level = built(file, geometry);
      const { engine } = startVariant(new FitFactory(geometry, level, new ManualClock()));
      const outcomes = witnessMoves(file, geometry).map((move) => playMove(engine, move));
      const moves = engine.snapshot().moveCount();
      const last = file.section.stars[file.section.stars.length - 1];
      const stars = level.starsFor(moves, ElapsedTime.ofMs(last?.maxElapsedMs ?? 0));
      return { outcomes, moves, stars };
    },
  });
}

// The topology of each bundled file, once each, in the order of the names.
const topologiesOf = (files: [string, LevelFile][]) => [
  ...new Set(files.map(([, file]) => file.topology)),
];

describe('bundled Fit levels', () => {
  // Each figure numbers its levels from 1, and the id of a level names its figure (#354).
  // So a new level of one figure moves no id of another figure: an id is the key of a saved
  // result (classes.md decision 57). The test groups the files by `topology`, so an id
  // whose prefix names another figure fails it.
  it('should_number_the_levels_of_each_figure_from_one_in_the_order_of_their_ids_when_the_folder_is_read', () => {
    const files = bundledFiles();

    expect(topologiesOf(files)).toEqual(FIGURES.map(([topology]) => topology));
    for (const [topology, prefix, least] of FIGURES) {
      const group = files.filter(([, file]) => file.topology === topology);
      expect([topology, group.length >= least]).toEqual([topology, true]);
      expect(group.map(([name, file]) => [name, file.levelId, file.order])).toEqual(
        group.map((_, index) => {
          const id = `${prefix}${String(index + 1).padStart(2, '0')}`;
          return [`${id}.json`, id, index + 1];
        }),
      );
    }
  });

  // A5: the builder checks the witness, and the real Fit rules win the level with it.
  // Each level is played on the geometry of its figure, also on the square and the triangle.
  it('should_build_each_level_and_win_it_with_its_witness_when_the_fit_rules_play_it', () => {
    const files = bundledFiles();

    expect(topologiesOf(files)).toEqual(FIGURES.map(([topology]) => topology));
    for (const [name, file] of files) {
      const { outcomes, moves } = witnessPlay(file);

      const playing = file.section.witness.slice(1).map(() => Outcome.playing);
      expect([name, outcomes]).toEqual([name, [...playing, Outcome.victory]]);
      expect([name, moves]).toEqual([name, Moves.of(file.section.witness.length)]);
    }
  });
});
