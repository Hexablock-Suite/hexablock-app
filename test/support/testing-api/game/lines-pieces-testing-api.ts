import type { MoveResult } from '../../../../src/application/game/move-result';
import type { Result } from '../../../../src/application/result';
import type { GeometryFactory } from '../../../../src/domain/engine/geometry/geometry-factory';
import { RegionSize } from '../../../../src/domain/engine/geometry/region-size';
import {
  LinesFactory,
  LinesSettings,
} from '../../../../src/domain/variants/hexa-lines/lines-factory';
import type { LinesView } from '../../../../src/domain/variants/hexa-lines/lines-state';
import { gameUseCases, valueOf } from '../../application/game-use-cases';
import { StepRandom } from '../../engine/step-random';
import { delivered } from '../../engine/value-receiver';
import { GameBoardMother } from '../../mothers/game-board-mother';
import { linesViewData } from '../../variants/view-data';
import { TestingApi } from '../testing-api';

const STARTS = 40;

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
// Each Lines game takes the region of size 5, the shapes of its geometry and the four colors,
// as `registeredGames()` of the composition root gives them.
async function drawnPieces<TCoord>(geometry: GeometryFactory<TCoord>): Promise<TCoord[][]> {
  const shapes = geometry.createPieceShapes();
  const [first, ...rest] = shapes;
  if (first === undefined) throw new RangeError('The geometry registers no shape.');
  const factory = new LinesFactory(
    geometry,
    LinesSettings.of(RegionSize.of(5), [first, ...rest], GameBoardMother.linesColors()),
  );
  const { startGame } = gameUseCases(factory, undefined, undefined, walkingSeeds());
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

// The Testing API of `StartGame` of Hexa Lines: the tray pieces (issues #579, #496 and #495).
export class LinesPiecesTestingApi extends TestingApi<MoveResult<unknown, unknown, unknown>> {
  private figures: Awaited<ReturnType<typeof checkFigure>>[] = [];
  private start: (() => Promise<Result<MoveResult<unknown, unknown, unknown>>>) | undefined;
  private trays: [number, string][][] = [];

  // A hexagon Lines game with a shape of one cell, a shape of two cells, two colors and the
  // seed 0 for its match.
  givenALinesGameOfTwoShapesAndTwoColorsWithTheSeedZero(): this {
    return this.givenALinesGameOfTwoShapesAndTwoColorsWithSeed(0);
  }

  private givenALinesGameOfTwoShapesAndTwoColorsWithSeed(seed: number): this {
    this.start = this.startForSeed(seed);
    return this;
  }

  private startForSeed(seed: number): () => Promise<Result<MoveResult<unknown, unknown, unknown>>> {
    const [red, blue] = GameBoardMother.linesColors();
    const factory = new LinesFactory(
      GameBoardMother.hexFigure(),
      LinesSettings.of(
        RegionSize.of(5),
        [GameBoardMother.oneCellShape(), GameBoardMother.twoCellShape()],
        [red, blue],
      ),
    );
    const { startGame } = gameUseCases(
      factory,
      undefined,
      undefined,
      new StepRandom([seed / 2 ** 32]),
    );
    return () => startGame.execute({});
  }

  async whenTwoGamesStartWithTheSameDraw(): Promise<this> {
    const first = valueOf(await this.startForSeed(0)());
    const second = valueOf(await this.startForSeed(0)());
    this.trays = [this.trayOf(first), this.trayOf(second)];
    return this;
  }

  async whenGamesStartWithDifferentDraws(): Promise<this> {
    const first = valueOf(await this.startForSeed(0)());
    const second = valueOf(await this.startForSeed(1)());
    this.trays = [this.trayOf(first), this.trayOf(second)];
    return this;
  }

  // Each figure starts the games of the seeds 0 to `STARTS` - 1.
  async whenTheGamesOfTheSeedsStartOnEachFigure(): Promise<this> {
    await this.arranged();
    this.figures = [
      await checkFigure(GameBoardMother.hexFigure()),
      await checkFigure(GameBoardMother.squareFigure()),
      await checkFigure(GameBoardMother.triangleFigure()),
    ];
    return this;
  }

  whenTheGameStarts(): Promise<this> {
    return this.act(() => this.start!());
  }

  thenTheFiguresAnswer(...expected: { valid: boolean; everyShapeDrawn: boolean }[]): this {
    expect(this.figures).toEqual(expected);
    return this;
  }

  // The count of cells and the color of each tray piece.
  thenTheTrayPiecesAre(...expected: [number, string][]): this {
    const { tray } = linesViewData(this.value().payload as LinesView<unknown>);
    expect(
      tray.map((piece) => [piece.coveredCoordinates().length, delivered(piece.occupant())]),
    ).toEqual(expected);
    return this;
  }

  thenTheTrayHasThreePieces(): this {
    expect(this.trayOf(this.value())).toHaveLength(3);
    return this;
  }

  thenTheTwoTraysAreEqual(): this {
    expect(this.trays[0]).toEqual(this.trays[1]);
    return this;
  }

  thenTheTwoTraysAreDifferent(): this {
    expect(this.trays[0]).not.toEqual(this.trays[1]);
    return this;
  }

  private trayOf(answer: MoveResult<unknown, unknown, unknown>): [number, string][] {
    const { tray } = linesViewData(answer.payload as LinesView<unknown>);
    return tray.map((piece) => [piece.coveredCoordinates().length, delivered(piece.occupant())]);
  }
}
