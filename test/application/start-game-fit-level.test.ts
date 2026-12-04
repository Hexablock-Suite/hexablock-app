/** @jest-environment node */
import { GameIdMother } from '../support/mothers/game-id-mother';
import { LevelFileMother } from '../support/mothers/level-file-mother';
import { LevelFileStartTestingApi } from '../support/testing-api/game/level-file-start-testing-api';
import { RootStartTestingApi } from '../support/testing-api/game/root-start-testing-api';

// Issue #579, cases R4 and R5: what `StartGame` gives for a Fit level.
// R4 (FIT-19) starts the bundled level `fit-01` through the composition root.
// R5 (FIT-16, FIT-17, FIT-18) runs the real `LevelGameFactories` and the real level builder of
// Fit over a level repository double that holds one broken level file. A refused level gives
// `start-failed` with the text of the check, and the game repository keeps no game.

describe('StartGame of a Fit level', () => {
  // `fit-01` has a figure of 6 cells and the pieces `a`, `b` and `c`.
  it('should_start_with_an_empty_figure_and_every_piece_in_the_tray_when_a_fit_level_starts', async () => {
    const api = await new RootStartTestingApi().whenAGameStarts(GameIdMother.fit(), 'fit-01');

    api.thenTheFitGameStartsAs({ filled: 0, free: 6, tray: ['a', 'b', 'c'], placed: [], moves: 0 });
  });
});

// The code and the text of a failed start of a Fit level file.
async function startOf(file: Parameters<LevelFileStartTestingApi['givenAFitLevelFile']>[0]) {
  return new LevelFileStartTestingApi().givenAFitLevelFile(file).whenTheLevelOfTheFileStarts();
}

const INEXACT = 'The witness of a Fit level does not cover its figure exactly.';

// The witness of `fitLevelFile()` places `a` at (0, 0), `b` turned at (2, 0) and `c` at (1, 1).
const [placeA, placeB, placeC] = LevelFileMother.fit().section.witness;

describe('StartGame of a Fit level that breaks a rule of its file', () => {
  // A fourth piece of one cell gives the pieces 7 cells for a figure of 6.
  it('should_answer_start_failed_when_the_pieces_area_differs_from_the_figure_area', async () => {
    const file = LevelFileMother.fit();
    const broken = LevelFileMother.fitWith('pieces', [
      ...file.section.pieces,
      { id: 'd', cells: [[0, 0]] },
    ]);

    const api = await startOf(broken);

    api.thenTheStartFailsWithTheText(
      'The pieces of a Fit level do not have the area of its figure.',
    );
  });

  it.each([
    { name: 'a gap', witness: [placeA, placeB, { piece: 'c', rotation: 0, at: [3, 0] }] },
    { name: 'an overlap', witness: [placeA, placeB, { piece: 'c', rotation: 0, at: [0, 0] }] },
    { name: 'a repeated piece', witness: [placeA, placeB, placeC, placeC] },
    { name: 'a missing piece', witness: [placeA, placeB] },
  ])(
    'should_answer_start_failed_when_the_witness_does_not_cover_the_figure_exactly',
    async ({ witness }) => {
      const api = await startOf(LevelFileMother.fitWith('witness', witness));

      api.thenTheStartFailsWithTheText(INEXACT);
    },
  );

  // The square level names its own figure, so the hexagon does not lock it.
  it('should_answer_start_failed_when_the_level_file_is_of_another_geometry', async () => {
    const api = await startOf(LevelFileMother.squareFit());

    api.thenTheStartFailsWithTheText(
      'A Fit level builder cannot read the coordinates of another topology.',
    );
  });
});

// Issue #496: a level file comes from outside the app, from the bundled files or from the
// backend. Each row breaks one check that the level builder of Fit or a value object runs on
// the file, and the start fails with the text of that check.
describe('StartGame of a Fit level whose file breaks the level format', () => {
  const { stars: _stars, ...noStars } = LevelFileMother.fit().section;
  const file = LevelFileMother.fit();
  const piecesWithTwoA = file.section.pieces.map((piece) =>
    piece.id === 'c' ? { ...piece, id: 'a' } : piece,
  );

  it.each([
    {
      file: { ...file, section: noStars },
      message: 'The section of a Fit level needs a figure, pieces, a witness and stars.',
    },
    {
      file: LevelFileMother.fitWith('pieces', []),
      message: 'A Fit level needs a list of one item or more in each field.',
    },
    {
      file: LevelFileMother.fitWith('figure', [[0, 0], '1,0']),
      message: 'A cell of a Fit level is a list of numbers.',
    },
    {
      file: LevelFileMother.fitWith('pieces', [{ id: 1, cells: [[0, 0]] }]),
      message: 'A piece of a Fit level needs a text id and cells.',
    },
    {
      file: LevelFileMother.fitWith('witness', [{ piece: 1, rotation: 0, at: [0, 0] }]),
      message: 'A placement of a Fit witness needs a piece id, a rotation and an offset.',
    },
    {
      file: LevelFileMother.fitWith('stars', [{ maxMoves: '12', maxElapsedMs: 120000 }]),
      message: 'A star of a Fit level needs a move count and a time.',
    },
    {
      file: LevelFileMother.fitWith('pieces', [{ id: ' ', cells: [[0, 0]] }]),
      message: 'A piece id cannot be empty.',
    },
    {
      file: LevelFileMother.fitWith('witness', [{ piece: 'a', rotation: 0.5, at: [0, 0] }]),
      message: 'A turn count needs a whole number, not 0.5.',
    },
    {
      file: LevelFileMother.fitWith('stars', [{ maxMoves: -1, maxElapsedMs: 120000 }]),
      message: 'A move count needs a whole number of 0 or more, not -1.',
    },
    {
      file: LevelFileMother.fitWith('stars', [{ maxMoves: 12, maxElapsedMs: -1 }]),
      message: 'An elapsed time needs a whole number of milliseconds of 0 or more, not -1.',
    },
    {
      file: LevelFileMother.fitWith('figure', [[0]]),
      message: 'A hex coordinate needs two values, not 1.',
    },
    {
      file: LevelFileMother.fitWith('figure', [[0.5, 0]]),
      message: 'A hex coordinate needs whole numbers, not 0.5, 0.',
    },
    {
      file: LevelFileMother.fitWith('pieces', piecesWithTwoA),
      message: 'The level has two pieces with one id.',
    },
  ])(
    'should_answer_start_failed_with_the_text_of_the_check_when_the_fit_level_file_breaks_it',
    async ({ file: broken, message }) => {
      const api = await startOf(broken);

      api.thenTheStartFailsWithTheText(message);
    },
  );

  it.each([
    {
      figure: LevelFileMother.squareFigure(),
      cell: [0],
      message: 'A square coordinate needs two values, not 1.',
    },
    {
      figure: LevelFileMother.squareFigure(),
      cell: [0.5, 0],
      message: 'A square coordinate needs whole numbers, not 0.5, 0.',
    },
    {
      figure: LevelFileMother.triangleFigure(),
      cell: [0],
      message: 'A triangle coordinate needs two values, not 1.',
    },
    {
      figure: LevelFileMother.triangleFigure(),
      cell: [0.5, 0],
      message: 'A triangle coordinate needs whole numbers, not 0.5, 0.',
    },
  ])(
    'should_answer_start_failed_with_the_text_of_the_check_when_a_cell_of_a_square_or_triangle_level_breaks_it',
    async ({ figure, cell, message }) => {
      const api = await new LevelFileStartTestingApi()
        .givenAFitLevelFile(LevelFileMother.bundledFitWith(figure, 'figure', [cell]), figure)
        .whenTheLevelOfTheFileStarts();

      api.thenTheStartFailsWithTheText(message);
    },
  );
});
