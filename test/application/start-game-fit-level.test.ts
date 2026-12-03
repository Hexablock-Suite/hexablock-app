/** @jest-environment node */
import { LevelGameFactories } from '../../src/adapters/level-game-factories';
import fit01 from '../../src/adapters/levels/fit/fit-01.json';
import fitSquare01 from '../../src/adapters/levels/fit/fit-square-01.json';
import fitTriangle01 from '../../src/adapters/levels/fit/fit-triangle-01.json';
import { StartGame } from '../../src/application/game/start-game';
import type { LevelRepository } from '../../src/application/ports/level-repository';
import type { GeometryFactory } from '../../src/domain/engine/geometry/geometry-factory';
import { HexGeometry } from '../../src/domain/engine/geometry/hex-geometry';
import { SquareGeometry } from '../../src/domain/engine/geometry/square-geometry';
import { TriangleGeometry } from '../../src/domain/engine/geometry/triangle-geometry';
import { LevelDefinition } from '../../src/domain/progress/level-definition';
import { LevelId } from '../../src/domain/progress/level-id';
import { GameId } from '../../src/domain/shared/game-id';
import { TopologyId } from '../../src/domain/shared/topology-id';
import type { FitMove } from '../../src/domain/variants/hexa-fit/fit-move';
import type { FitState, FitView } from '../../src/domain/variants/hexa-fit/fit-state';
import { fitLevelVariant } from '../../src/domain/variants/hexa-fit/fit-level-variant';
import type { PieceId } from '../../src/domain/variants/hexa-fit/piece-id';
import { CompositionRoot } from '../../src/infrastructure/composition-root';
import { errorOf, MemoryGameRepository, valueOf } from '../support/application/game-use-cases';
import { RecordingLogger } from '../support/application/recording-logger';
import { ManualClock } from '../support/engine/manual-clock';
import { CountingMatchIds } from '../support/engine/match-id';
import { delivered } from '../support/engine/value-receiver';
import { fitLevelFile, squareFitLevelFile } from '../support/variants/hexa-fit/fit-level-file';
import { fitViewData } from '../support/variants/view-data';

// Issue #579, cases R4 and R5: what `StartGame` gives for a Fit level.
// R4 (FIT-19) starts the bundled level `fit-01` through the composition root.
// R5 (FIT-16, FIT-17, FIT-18) runs the real `LevelGameFactories` and the real level builder of
// Fit over a level repository double that holds one broken level file. A refused level gives
// `start-failed` with the text of the check, and the game repository keeps no game.

const FIT = GameId.of('hexa-fit');

describe('StartGame of a Fit level', () => {
  // `fit-01` has a figure of 6 cells and the pieces `a`, `b` and `c`.
  it('should_start_with_an_empty_figure_and_every_piece_in_the_tray_when_a_fit_level_starts', async () => {
    const root = new CompositionRoot({ clock: new ManualClock(), logger: new RecordingLogger() });

    const started = valueOf(
      await root.gameUseCases(FIT).startGame.execute({ levelId: LevelId.of('fit-01') }),
    );

    const { remaining, placed, moves } = fitViewData(started.payload as FitView<unknown>);
    expect({
      filled: started.cells.length,
      free: started.freeSpaces.length,
      tray: remaining.map((piece) => delivered(piece.occupant())),
      placed,
      moves: delivered(moves),
    }).toEqual({ filled: 0, free: 6, tray: ['a', 'b', 'c'], placed: [], moves: 0 });
  });
});

// The data of one level file of the shared format.
type LevelFile = Parameters<typeof LevelDefinition.of>[0];

// The figure of a Fit game: its geometry, its topology and the bundled level that the root
// registers for it.
interface Figure<TCoord> {
  readonly geometry: GeometryFactory<TCoord>;
  readonly topology: TopologyId;
  readonly registered: LevelFile;
}

const HEX_FIGURE: Figure<unknown> = {
  geometry: new HexGeometry(),
  topology: TopologyId.hex,
  registered: fit01,
};

// A `StartGame` of Hexa Fit on `figure` over a repository that holds the one level `file`,
// with the real level factories of Fit.
function startGameWith<TCoord>(file: LevelFile, figure: Figure<TCoord>) {
  const level = LevelDefinition.of(file);
  const levels: LevelRepository = {
    list: async () => [level],
    levelOf: async (_gameId, levelId) => (level.levelId().equals(levelId) ? level : undefined),
    unavailable: async () => [],
  };
  const variant = fitLevelVariant(figure.geometry, new ManualClock());
  const games = new MemoryGameRepository<PieceId, TCoord, FitMove<TCoord>, FitState<TCoord>>();
  const factories = new LevelGameFactories(
    FIT,
    variant.factoryOf(LevelDefinition.of(figure.registered)),
    new CountingMatchIds(),
    levels,
    variant,
  );
  return {
    games,
    startGame: new StartGame(factories, games, levels, undefined, FIT, figure.topology),
  };
}

// The code and the text of the failed start of `file`, and whether a game runs after it.
async function failedStartOf(file: LevelFile, figure: Figure<unknown> = HEX_FIGURE) {
  const { games, startGame } = startGameWith(file, figure);
  const error = errorOf(await startGame.execute({ levelId: LevelId.of(file.levelId) }));
  return { code: error.code, message: error.message, running: games.current() !== undefined };
}

const INEXACT = 'The witness of a Fit level does not cover its figure exactly.';

// The witness of `fitLevelFile()` places `a` at (0, 0), `b` turned at (2, 0) and `c` at (1, 1).
const [placeA, placeB, placeC] = fitLevelFile().section.witness;

describe('StartGame of a Fit level that breaks a rule of its file', () => {
  // A fourth piece of one cell gives the pieces 7 cells for a figure of 6.
  it('should_answer_start_failed_when_the_pieces_area_differs_from_the_figure_area', async () => {
    const file = fitLevelFile();
    const broken = {
      ...file,
      section: { ...file.section, pieces: [...file.section.pieces, { id: 'd', cells: [[0, 0]] }] },
    };

    const answer = await failedStartOf(broken);

    expect(answer).toEqual({
      code: 'start-failed',
      message: 'The pieces of a Fit level do not have the area of its figure.',
      running: false,
    });
  });

  it.each([
    { name: 'a gap', witness: [placeA, placeB, { piece: 'c', rotation: 0, at: [3, 0] }] },
    { name: 'an overlap', witness: [placeA, placeB, { piece: 'c', rotation: 0, at: [0, 0] }] },
    { name: 'a repeated piece', witness: [placeA, placeB, placeC, placeC] },
    { name: 'a missing piece', witness: [placeA, placeB] },
  ])(
    'should_answer_start_failed_when_the_witness_does_not_cover_the_figure_exactly',
    async ({ witness }) => {
      const file = fitLevelFile();

      const answer = await failedStartOf({ ...file, section: { ...file.section, witness } });

      expect(answer).toEqual({ code: 'start-failed', message: INEXACT, running: false });
    },
  );

  // The square level names its own figure, so the hexagon does not lock it.
  it('should_answer_start_failed_when_the_level_file_is_of_another_geometry', async () => {
    const answer = await failedStartOf(squareFitLevelFile());

    expect(answer).toEqual({
      code: 'start-failed',
      message: 'A Fit level builder cannot read the coordinates of another topology.',
      running: false,
    });
  });
});

// One field of the section of `fitLevelFile()` set to `value`.
function fitFileWith(field: string, value: unknown): LevelFile {
  const file = fitLevelFile();
  return { ...file, section: { ...file.section, [field]: value } };
}

// `fitFileWith()` on the first bundled level of `figure`.
function bundledFileWith(figure: Figure<unknown>, field: string, value: unknown): LevelFile {
  const file = figure.registered as LevelFile & { section: object };
  return { ...file, section: { ...file.section, [field]: value } };
}

const SQUARE_FIGURE: Figure<unknown> = {
  geometry: new SquareGeometry(),
  topology: TopologyId.square,
  registered: fitSquare01,
};
const TRIANGLE_FIGURE: Figure<unknown> = {
  geometry: new TriangleGeometry(),
  topology: TopologyId.triangle,
  registered: fitTriangle01,
};

// Issue #496: a level file comes from outside the app, from the bundled files or from the
// backend. Each row breaks one check that the level builder of Fit or a value object runs on
// the file, and the start fails with the text of that check.
describe('StartGame of a Fit level whose file breaks the level format', () => {
  const { stars: _stars, ...noStars } = fitLevelFile().section;
  const file = fitLevelFile();
  const piecesWithTwoA = file.section.pieces.map((piece) =>
    piece.id === 'c' ? { ...piece, id: 'a' } : piece,
  );

  it.each([
    {
      file: { ...file, section: noStars },
      message: 'The section of a Fit level needs a figure, pieces, a witness and stars.',
    },
    {
      file: fitFileWith('pieces', []),
      message: 'A Fit level needs a list of one item or more in each field.',
    },
    {
      file: fitFileWith('figure', [[0, 0], '1,0']),
      message: 'A cell of a Fit level is a list of numbers.',
    },
    {
      file: fitFileWith('pieces', [{ id: 1, cells: [[0, 0]] }]),
      message: 'A piece of a Fit level needs a text id and cells.',
    },
    {
      file: fitFileWith('witness', [{ piece: 1, rotation: 0, at: [0, 0] }]),
      message: 'A placement of a Fit witness needs a piece id, a rotation and an offset.',
    },
    {
      file: fitFileWith('stars', [{ maxMoves: '12', maxElapsedMs: 120000 }]),
      message: 'A star of a Fit level needs a move count and a time.',
    },
    {
      file: fitFileWith('pieces', [{ id: ' ', cells: [[0, 0]] }]),
      message: 'A piece id cannot be empty.',
    },
    {
      file: fitFileWith('witness', [{ piece: 'a', rotation: 0.5, at: [0, 0] }]),
      message: 'A turn count needs a whole number, not 0.5.',
    },
    {
      file: fitFileWith('stars', [{ maxMoves: -1, maxElapsedMs: 120000 }]),
      message: 'A move count needs a whole number of 0 or more, not -1.',
    },
    {
      file: fitFileWith('stars', [{ maxMoves: 12, maxElapsedMs: -1 }]),
      message: 'An elapsed time needs a whole number of milliseconds of 0 or more, not -1.',
    },
    {
      file: fitFileWith('figure', [[0]]),
      message: 'A hex coordinate needs two values, not 1.',
    },
    {
      file: fitFileWith('figure', [[0.5, 0]]),
      message: 'A hex coordinate needs whole numbers, not 0.5, 0.',
    },
    {
      file: fitFileWith('pieces', piecesWithTwoA),
      message: 'The level has two pieces with one id.',
    },
  ])(
    'should_answer_start_failed_with_the_text_of_the_check_when_the_fit_level_file_breaks_it',
    async ({ file: broken, message }) => {
      const answer = await failedStartOf(broken);

      expect(answer).toEqual({ code: 'start-failed', message, running: false });
    },
  );

  it.each([
    {
      figure: SQUARE_FIGURE,
      cell: [0],
      message: 'A square coordinate needs two values, not 1.',
    },
    {
      figure: SQUARE_FIGURE,
      cell: [0.5, 0],
      message: 'A square coordinate needs whole numbers, not 0.5, 0.',
    },
    {
      figure: TRIANGLE_FIGURE,
      cell: [0],
      message: 'A triangle coordinate needs two values, not 1.',
    },
    {
      figure: TRIANGLE_FIGURE,
      cell: [0.5, 0],
      message: 'A triangle coordinate needs whole numbers, not 0.5, 0.',
    },
  ])(
    'should_answer_start_failed_with_the_text_of_the_check_when_a_cell_of_a_square_or_triangle_level_breaks_it',
    async ({ figure, cell, message }) => {
      const answer = await failedStartOf(bundledFileWith(figure, 'figure', [cell]), figure);

      expect(answer).toEqual({ code: 'start-failed', message, running: false });
    },
  );
});
