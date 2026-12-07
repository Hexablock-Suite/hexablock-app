/** @jest-environment node */
import type { LinesView } from '../../src/domain/variants/hexa-lines/lines-state';
import { hex, type HexCoord } from '../../src/domain/engine/geometry/hex-topology';
import { HexGeometry } from '../../src/domain/engine/geometry/hex-geometry';
import { GameId } from '../../src/domain/shared/game-id';
import { TopologyId } from '../../src/domain/shared/topology-id';
import { CompositionRoot } from '../../src/infrastructure/composition-root';
import { valueOf } from '../support/application/game-use-cases';
import { RecordingLogger } from '../support/application/recording-logger';
import { ManualClock } from '../support/engine/manual-clock';
import { delivered } from '../support/engine/value-receiver';
import { linesViewData } from '../support/variants/view-data';

// The hook of four cells, the jury variation «a new piece shape» (APP-NFR-06, issue #554).
// The cases start Hexa Lines games through `StartGame` of the composition root, so they read
// the shapes that the root registers for each figure.

const STARTS = 40;
const topology = new HexGeometry().createTopology();
const nameOf = (cells: readonly HexCoord[]) =>
  cells
    .map((c) => delivered(topology.key(c)))
    .sort()
    .join(' ');
const HOOK = nameOf([hex(0, 0), hex(1, 0), hex(2, 0), hex(0, 1)]);

// The names of the shapes in the trays of `STARTS` hexagon Lines games of one root.
async function hexagonTrays(): Promise<Set<string>> {
  const root = new CompositionRoot({ clock: new ManualClock(), logger: new RecordingLogger() });
  const { startGame } = root.gameUseCases(GameId.of('hexa-lines'), TopologyId.hex);
  const names = new Set<string>();
  for (let start = 0; start < STARTS; start += 1) {
    const started = valueOf(await startGame.execute({}));
    const { tray } = linesViewData(started.payload as LinesView<HexCoord>);
    for (const piece of tray) names.add(nameOf(piece.coveredCoordinates()));
  }
  return names;
}

describe('StartGame of Hexa Lines on the hexagon', () => {
  it('should_offer_the_hook_of_four_cells_beside_the_shapes_of_the_geometry_when_games_start_on_the_hexagon', async () => {
    const drawn = await hexagonTrays();
    const base = new HexGeometry().createPieceShapes().map((shape) => nameOf(shape.cells()));

    expect([...drawn].sort()).toEqual([...base, HOOK].sort());
  });
});
