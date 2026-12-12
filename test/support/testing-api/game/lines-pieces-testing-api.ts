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
import { seededRandom, StepRandom } from '../../engine/step-random';
import { delivered } from '../../engine/value-receiver';
import { GameBoardMother } from '../../mothers/game-board-mother';
import { linesViewData } from '../../variants/view-data';
import { TestingApi } from '../testing-api';

type Started = MoveResult<unknown, unknown, unknown>;
type Start = () => Promise<Result<Started>>;
type Figure = GeometryFactory<unknown>;

// The starts of one case on a figure, one for each seed from 0. They are enough to offer every
// shape that a figure registers.
const STARTS = 40;

// A source double whose draws pick the seeds 0, 1, 2 and on, one for each match.
function walkingSeeds(): StepRandom {
  return new StepRandom(Array.from({ length: STARTS }, (_, seed) => seed / 2 ** 32));
}

// The name of a shape: the sorted keys of its cells.
function nameOf(figure: Figure, cells: readonly unknown[]): string {
  const topology = figure.createTopology();
  return cells
    .map((c) => delivered(topology.key(c)))
    .sort()
    .join(' ');
}

// True when each cell reaches every other cell through neighbors inside the shape.
function isConnected(figure: Figure, cells: readonly unknown[]): boolean {
  const topology = figure.createTopology();
  const keyOf = (c: unknown) => delivered(topology.key(c));
  const inShape = new Set(cells.map(keyOf));
  const reached = new Set<string>();
  const queue = cells.slice(0, 1);
  while (queue.length > 0) {
    const cell = queue.shift();
    if (reached.has(keyOf(cell))) continue;
    reached.add(keyOf(cell));
    for (const next of topology.neighbors(cell)) {
      if (inShape.has(keyOf(next)) && !reached.has(keyOf(next))) queue.push(next);
    }
  }
  return reached.size === inShape.size;
}

// The start of a Lines game on `figure` with the region of size 5, the shapes of its geometry and
// the four colors, as `registeredGames()` of the composition root gives them.
function startOn(figure: Figure): Start {
  const [first, ...rest] = figure.createPieceShapes();
  if (first === undefined) throw new RangeError('The geometry registers no shape.');
  const settings = LinesSettings.of(
    RegionSize.of(5),
    [first, ...rest],
    GameBoardMother.linesColors(),
  );
  const { startGame } = gameUseCases(
    new LinesFactory(figure, settings),
    undefined,
    undefined,
    walkingSeeds(),
  );
  return () => startGame.execute({});
}

// The start of a hexagon Lines game with a shape of one cell, a shape of two cells and two
// colors. Each match takes the seed `seed`.
function startWithTheSeed(seed: number): Start {
  const [red, blue] = GameBoardMother.linesColors();
  const settings = LinesSettings.of(
    RegionSize.of(5),
    [GameBoardMother.oneCellShape(), GameBoardMother.twoCellShape()],
    [red, blue],
  );
  const { startGame } = gameUseCases(
    new LinesFactory(GameBoardMother.hexFigure(), settings),
    undefined,
    undefined,
    seededRandom(seed),
  );
  return () => startGame.execute({});
}

const trayOf = (answer: Started) => linesViewData(answer.payload as LinesView<unknown>).tray;

// The count of cells and the color of each tray piece.
function describedTray(answer: Started): [number, string][] {
  return trayOf(answer).map((piece) => [
    piece.coveredCoordinates().length,
    delivered(piece.occupant()),
  ]);
}

// The Testing API of `StartGame` of Hexa Lines: the tray pieces (issues #579, #496 and #495).
export class LinesPiecesTestingApi extends TestingApi<Started> {
  private figure: Figure = GameBoardMother.hexFigure();
  private start: Start | undefined;
  // The cells of each tray piece of every game that started.
  private readonly offered: (readonly unknown[])[] = [];
  private earlierTray: [number, string][] | undefined;

  // A Lines game of the app on `figure`. Its matches take the seeds 0, 1, 2 and on.
  givenALinesGameOn(figure: Figure): this {
    this.figure = figure;
    this.start = startOn(figure);
    return this;
  }

  // Every game before the last seed started.
  givenTheGamesOfTheEarlierSeedsStarted(): this {
    return this.arrange(async () => {
      for (let seed = 0; seed < STARTS - 1; seed += 1) valueOf(await this.startAGame());
    });
  }

  givenALinesGameOfTwoShapesAndTwoColorsWithTheSeed(seed: number): this {
    this.start = startWithTheSeed(seed);
    return this;
  }

  // Another game of the same shapes and colors started before, with the seed `seed`.
  givenTheTrayOfAnEarlierGameWithTheSeed(seed: number): this {
    return this.arrange(async () => {
      this.earlierTray = describedTray(valueOf(await startWithTheSeed(seed)()));
    });
  }

  whenTheGameStarts(): Promise<this> {
    return this.act(() => this.startAGame());
  }

  thenEveryOfferedPieceIsOneConnectedShapeOf1To5Cells(): this {
    const wrong = this.offered.filter(
      (cells) => cells.length < 1 || cells.length > 5 || !isConnected(this.figure, cells),
    );
    expect(wrong).toEqual([]);
    expect(this.offered).toHaveLength(3 * STARTS);
    return this;
  }

  // The trays of the games hold each shape that the geometry of the figure registers.
  thenEveryShapeOfTheFigureIsOffered(): this {
    const shapes = this.figure
      .createPieceShapes()
      .map((shape) => nameOf(this.figure, shape.cells()));
    expect(this.offered.map((cells) => nameOf(this.figure, cells))).toEqual(
      expect.arrayContaining(shapes),
    );
    return this;
  }

  // The count of cells and the color of each tray piece.
  thenTheTrayPiecesAre(...expected: [number, string][]): this {
    expect(describedTray(this.value())).toEqual(expected);
    return this;
  }

  thenTheTrayHasThreePieces(): this {
    expect(trayOf(this.value())).toHaveLength(3);
    return this;
  }

  thenTheTrayIsThatOfTheEarlierGame(): this {
    expect(describedTray(this.value())).toEqual(this.earlierTray);
    return this;
  }

  thenTheTrayIsNotThatOfTheEarlierGame(): this {
    expect(this.earlierTray).toBeDefined();
    expect(describedTray(this.value())).not.toEqual(this.earlierTray);
    return this;
  }

  private async startAGame(): Promise<Result<Started>> {
    const answer = await this.start!();
    this.offered.push(...trayOf(valueOf(answer)).map((piece) => piece.coveredCoordinates()));
    return answer;
  }
}
