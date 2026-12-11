/** @jest-environment node */
import { LinesPiecesTestingApi } from '../support/testing-api/game/lines-pieces-testing-api';

// Issue #579, case R2: a Lines piece is one connected shape of 1 to 5 cells (LIN-02).
// One fixed draw covers only the drawn pieces. So the random source double walks the seeds
// 0 to 39, one seed for each start, and the test also checks that the trays of
// these starts hold every shape that the geometry of the figure registers.

describe('StartGame of Hexa Lines', () => {
  it('should_offer_only_connected_pieces_of_1_to_5_cells_when_the_draws_walk_every_lines_shape', async () => {
    const api = await new LinesPiecesTestingApi().whenTheGamesOfTheSeedsStartOnEachFigure();

    api.thenTheFiguresAnswer(
      { valid: true, everyShapeDrawn: true },
      { valid: true, everyShapeDrawn: true },
      { valid: true, everyShapeDrawn: true },
    );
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
      .givenALinesGameOfTwoShapesAndTwoColorsWithTheSeedZero()
      .whenTheGameStarts();

    api.thenTheTrayHasThreePieces();
  });

  it('should_pick_the_shape_with_the_first_number_and_the_color_with_the_second_when_a_tray_piece_is_drawn', async () => {
    const api = await new LinesPiecesTestingApi()
      .givenALinesGameOfTwoShapesAndTwoColorsWithTheSeedZero()
      .whenTheGameStarts();

    api.thenTheTrayPiecesAre([1, 'red'], [1, 'red'], [1, 'blue']);
  });

  it('should_draw_the_same_ordered_shapes_and_colors_when_the_match_draw_is_the_same', async () => {
    const api = await new LinesPiecesTestingApi()
      .givenALinesGameOfTwoShapesAndTwoColorsWithTheSeedZero()
      .whenTwoGamesStartWithTheSameDraw();

    api.thenTheTwoTraysAreEqual();
  });

  it('should_draw_different_ordered_shapes_or_colors_when_the_match_draw_is_different', async () => {
    const api = await new LinesPiecesTestingApi().whenGamesStartWithDifferentDraws();

    api.thenTheTwoTraysAreDifferent();
  });
});
