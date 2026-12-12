/** @jest-environment node */
import { GameBoardMother } from '../support/mothers/game-board-mother';
import { LinesPiecesTestingApi } from '../support/testing-api/game/lines-pieces-testing-api';

// Issue #579, case R2: a Lines piece is one connected shape of 1 to 5 cells (LIN-02), and each
// registered shape can be drawn (LIN-03). One fixed draw covers only the drawn pieces. So the
// random source double walks the seeds 0 to 39, one seed for each start. The Given part starts the
// games of the seeds 0 to 38, and the action starts the game of the last seed.
describe.each([
  { figure: 'the hexagon', geometry: GameBoardMother.hexFigure() },
  { figure: 'the square', geometry: GameBoardMother.squareFigure() },
  { figure: 'the triangle', geometry: GameBoardMother.triangleFigure() },
])('StartGame of Hexa Lines on $figure', ({ geometry }) => {
  const afterTheEarlierSeeds = () =>
    new LinesPiecesTestingApi().givenALinesGameOn(geometry).givenTheGamesOfTheEarlierSeedsStarted();

  it('should_offer_only_connected_pieces_of_1_to_5_cells_when_the_draws_walk_the_seeds', async () => {
    const api = await afterTheEarlierSeeds().whenTheGameStarts();

    api.thenEveryOfferedPieceIsOneConnectedShapeOf1To5Cells();
  });

  it('should_offer_every_shape_of_the_figure_when_the_draws_walk_the_seeds', async () => {
    const api = await afterTheEarlierSeeds().whenTheGameStarts();

    api.thenEveryShapeOfTheFigureIsOffered();
  });
});

// Issue #496 and D24 of `docs/REQUIREMENTS.md`: each tray piece reads two numbers of the seeded
// source of its match. The first number picks the shape, and the second picks the color. The
// settings hold a shape of one cell and a shape of two cells, and two colors, so the order of the
// two picks changes the tray. The tray comes from the seed 0 and the seeded generator of the
// engine, which gives the same numbers for one seed (APP-NFR-07).
describe('StartGame of Hexa Lines with a fixed seed', () => {
  it('should_start_with_three_pieces_when_a_new_lines_game_is_started', async () => {
    const api = await new LinesPiecesTestingApi()
      .givenALinesGameOfTwoShapesAndTwoColorsWithTheSeed(0)
      .whenTheGameStarts();

    api.thenTheTrayHasThreePieces();
  });

  it('should_pick_the_shape_with_the_first_number_and_the_color_with_the_second_when_a_tray_piece_is_drawn', async () => {
    const api = await new LinesPiecesTestingApi()
      .givenALinesGameOfTwoShapesAndTwoColorsWithTheSeed(0)
      .whenTheGameStarts();

    api.thenTheTrayPiecesAre([1, 'red'], [1, 'red'], [1, 'blue']);
  });

  it('should_draw_the_same_ordered_shapes_and_colors_when_the_match_draw_is_the_same', async () => {
    const api = await new LinesPiecesTestingApi()
      .givenTheTrayOfAnEarlierGameWithTheSeed(0)
      .givenALinesGameOfTwoShapesAndTwoColorsWithTheSeed(0)
      .whenTheGameStarts();

    api.thenTheTrayIsThatOfTheEarlierGame();
  });

  it('should_draw_different_ordered_shapes_or_colors_when_the_match_draw_is_different', async () => {
    const api = await new LinesPiecesTestingApi()
      .givenTheTrayOfAnEarlierGameWithTheSeed(0)
      .givenALinesGameOfTwoShapesAndTwoColorsWithTheSeed(1)
      .whenTheGameStarts();

    api.thenTheTrayIsNotThatOfTheEarlierGame();
  });
});
