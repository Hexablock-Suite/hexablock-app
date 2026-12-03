/** @jest-environment node */
import { Color } from '../../src/domain/engine/color';
import type { GeometryFactory } from '../../src/domain/engine/geometry/geometry-factory';
import { HexGeometry } from '../../src/domain/engine/geometry/hex-geometry';
import { hex } from '../../src/domain/engine/geometry/hex-topology';
import { CellNode, ShapeGroup } from '../../src/domain/engine/geometry/shape-node';
import { RegionSize } from '../../src/domain/engine/geometry/region-size';
import { SquareGeometry } from '../../src/domain/engine/geometry/square-geometry';
import { TriangleGeometry } from '../../src/domain/engine/geometry/triangle-geometry';
import { LinesFactory, LinesSettings } from '../../src/domain/variants/hexa-lines/lines-factory';
import type { LinesView } from '../../src/domain/variants/hexa-lines/lines-state';
import { gameUseCases, valueOf } from '../support/application/game-use-cases';
import { StepRandom } from '../support/engine/step-random';
import { delivered } from '../support/engine/value-receiver';
import { linesViewData } from '../support/variants/view-data';

// Issue #579, case R2: a Lines piece is one connected shape of 1 to 5 cells (LIN-02).
// One fixed draw covers only the drawn pieces. So the random source double walks the seeds
// 0 to `STARTS` - 1, one seed for each start, and the test also checks that the trays of
// these starts hold every shape that the geometry of the figure registers.
// Each Lines game takes the region of size 5, the shapes of its geometry and the four colors,
// as `registeredGames()` of the composition root gives them.

const STARTS = 40;
const COLORS = [Color.of('red'), Color.of('blue'), Color.of('green'), Color.of('yellow')] as const;

// A source double whose draws pick the seeds 0, 1, 2 and on, one for each match.
function walkingSeeds(): StepRandom {
  return new StepRandom(Array.from({ length: STARTS }, (_, seed) => seed / 2 ** 32));
}

// The name of a shape: the sorted keys of its cells.
function nameOf<TCoord>(geometry: GeometryFactory<TCoord>, cells: readonly TCoord[]): string {
  const topology = geometry.createTopology();
  return cells
    .map((c) => delivered(topology.key(c)))
    .sort()
    .join(' ');
}

// True when each cell reaches every other cell through neighbors inside the shape.
function isConnected<TCoord>(geometry: GeometryFactory<TCoord>, cells: readonly TCoord[]): boolean {
  const topology = geometry.createTopology();
  const keyOf = (c: TCoord) => delivered(topology.key(c));
  const inShape = new Set(cells.map(keyOf));
  const reached = new Set<string>();
  const queue = cells.slice(0, 1);
  while (queue.length > 0) {
    const cell = queue.shift() as TCoord;
    if (reached.has(keyOf(cell))) continue;
    reached.add(keyOf(cell));
    for (const next of topology.neighbors(cell)) {
      if (inShape.has(keyOf(next)) && !reached.has(keyOf(next))) queue.push(next);
    }
  }
  return reached.size === inShape.size;
}

// The cells of each tray piece of `STARTS` games that `StartGame` opens on `geometry`.
async function drawnPieces<TCoord>(geometry: GeometryFactory<TCoord>): Promise<TCoord[][]> {
  const shapes = geometry.createPieceShapes();
  const [first, ...rest] = shapes;
  if (first === undefined) throw new RangeError('The geometry registers no shape.');
  const factory = new LinesFactory(
    geometry,
    LinesSettings.of(RegionSize.of(5), [first, ...rest], COLORS),
    walkingSeeds(),
  );
  const { startGame } = gameUseCases(factory);
  const pieces: TCoord[][] = [];
  for (let start = 0; start < STARTS; start += 1) {
    const started = valueOf(await startGame.execute({}));
    const { tray } = linesViewData(started.payload as LinesView<TCoord>);
    pieces.push(...tray.map((piece) => piece.coveredCoordinates()));
  }
  return pieces;
}

// The answer for the pieces of one figure: whether every piece is connected with 1 to 5 cells,
// and whether the trays hold every registered shape of the figure.
async function checkFigure<TCoord>(geometry: GeometryFactory<TCoord>) {
  const pieces = await drawnPieces(geometry);
  const registered = geometry.createPieceShapes().map((shape) => nameOf(geometry, shape.cells()));
  const drawn = new Set(pieces.map((cells) => nameOf(geometry, cells)));
  return {
    valid: pieces.every(
      (cells) => cells.length >= 1 && cells.length <= 5 && isConnected(geometry, cells),
    ),
    everyShapeDrawn: registered.every((name) => drawn.has(name)),
  };
}

describe('StartGame of Hexa Lines', () => {
  it('should_offer_only_connected_pieces_of_1_to_5_cells_when_the_draws_walk_every_lines_shape', async () => {
    const figures = [
      await checkFigure(new HexGeometry()),
      await checkFigure(new SquareGeometry()),
      await checkFigure(new TriangleGeometry()),
    ];

    expect(figures).toEqual([
      { valid: true, everyShapeDrawn: true },
      { valid: true, everyShapeDrawn: true },
      { valid: true, everyShapeDrawn: true },
    ]);
  });
});

// Issue #496 and D24 of `docs/REQUIREMENTS.md`: each tray piece reads two numbers of the seeded
// source of its match. The first number picks the shape, and the second picks the color. The
// settings hold a shape of one cell and a shape of two cells, and two colors, so the order of the
// two picks changes the tray. The tray comes from the seed 0 and the seeded generator of the
// engine, which gives the same numbers for one seed (APP-NFR-07).
describe('StartGame of Hexa Lines with a fixed seed', () => {
  it('should_pick_the_shape_with_the_first_number_and_the_color_with_the_second_when_a_tray_piece_is_drawn', async () => {
    const one = new CellNode(hex(0, 0));
    const two = new ShapeGroup([new CellNode(hex(0, 0)), new CellNode(hex(1, 0))]);
    const factory = new LinesFactory(
      new HexGeometry(),
      LinesSettings.of(RegionSize.of(5), [one, two], [COLORS[0], COLORS[1]]),
      new StepRandom([0]),
    );
    const { startGame } = gameUseCases(factory);

    const started = valueOf(await startGame.execute({}));

    const { tray } = linesViewData(started.payload as LinesView<unknown>);
    expect(
      tray.map((piece) => [piece.coveredCoordinates().length, delivered(piece.occupant())]),
    ).toEqual([
      [1, 'red'],
      [1, 'red'],
      [1, 'blue'],
    ]);
  });
});
