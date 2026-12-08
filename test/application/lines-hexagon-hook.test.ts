/** @jest-environment node */
import { CompositionRoot } from '../../src/infrastructure/composition-root';
import { valueOf } from '../support/application/game-use-cases';
import { RecordingLogger } from '../support/application/recording-logger';
import { ManualClock } from '../support/engine/manual-clock';
import { FigureMother } from '../support/mothers/figure-mother';
import { GameBoardMother } from '../support/mothers/game-board-mother';
import { GameIdMother } from '../support/mothers/game-id-mother';
import { LinesMoveMother } from '../support/mothers/move-lines-mother';
import { linesViewData } from '../support/variants/view-data';

// The hook of four cells, the jury variation «a new piece shape» (APP-NFR-06, issue #554).
// The cases start Hexa Lines games through `StartGame` of the composition root, so they read
// the shapes that the root registers for each figure.

const STARTS = 40;
type Cells = Parameters<typeof LinesMoveMother.hexKeys>[0];
// The name of a shape: the sorted keys of its cells.
const nameOf = (cells: Cells) => LinesMoveMother.hexKeys(cells).join(' ');
// The cells (0, 0), (1, 0), (2, 0) and (0, 1).
const HOOK = ['0,0', '1,0', '2,0', '0,1'].sort().join(' ');

// The names of the shapes in the trays of `STARTS` hexagon Lines games of one root.
async function hexagonTrays(): Promise<Set<string>> {
  const root = new CompositionRoot({ clock: new ManualClock(), logger: new RecordingLogger() });
  const { startGame } = root.gameUseCases(GameIdMother.lines(), FigureMother.hex());
  const names = new Set<string>();
  for (let start = 0; start < STARTS; start += 1) {
    const started = valueOf(await startGame.execute({}));
    const { tray } = linesViewData(
      started.payload as Parameters<typeof linesViewData<Cells[number]>>[0],
    );
    for (const piece of tray) names.add(nameOf(piece.coveredCoordinates()));
  }
  return names;
}

describe('StartGame of Hexa Lines on the hexagon', () => {
  it('should_offer_the_hook_of_four_cells_beside_the_shapes_of_the_geometry_when_games_start_on_the_hexagon', async () => {
    const drawn = await hexagonTrays();
    const base = GameBoardMother.hexFigure()
      .createPieceShapes()
      .map((shape) => nameOf(shape.cells()));

    expect([...drawn].sort()).toEqual([...base, HOOK].sort());
  });
});
