/** @jest-environment node */
import { FigureMother } from '../support/mothers/figure-mother';
import { GameIdMother } from '../support/mothers/game-id-mother';
import { ProgressMother } from '../support/mothers/progress-mother';
import { CountStarsTestingApi } from '../support/testing-api/levels/count-stars-testing-api';

// `CountStars` gives the total of the stars that the levels of a figure keep, over the games
// of its request (STA-08, issue #712). The tests run the real `BundledLevelRepository` over the
// invented level files of `LevelFileMother`, so no case reads a bundled level (issue #639), and the
// real `LocalProgressRepository` over the in-memory `KeyValueStore`.

const FIT = GameIdMother.fit();
const SORT = GameIdMother.sort();
// `withStars()` gives the saved progress of a game that keeps the stars of each level (issue #811).
const { withStars } = ProgressMother;

describe('CountStars', () => {
  // The total adds the sum of each game, so the map owns no sum of its own.
  it('should_give_the_total_of_the_kept_stars_of_the_figure_when_levels_of_two_games_are_won', async () => {
    const api = new CountStarsTestingApi()
      .givenTheSavedProgress(withStars(FIT, ['fit-01', 2], ['fit-02', 3]))
      .givenTheSavedProgress(withStars(SORT, ['sort-01', 1]));

    await api.whenTheStarsAreCounted({ gameIds: [FIT, SORT], figure: FigureMother.hex() });

    api.thenTheTotalsAre(6);
  });

  // A level of another figure keeps its stars, but they count on its own figure only.
  // Exception to one action per case (#637, comment 7638750061): the ordered reads share
  // one progress store, so the later totals also check the effect of the earlier reads.
  it('should_leave_out_the_stars_of_another_figure_when_the_total_is_asked', async () => {
    const api = new CountStarsTestingApi().givenTheSavedProgress(
      withStars(FIT, ['fit-01', 2], ['fit-square-01', 3]),
    );

    await api.whenTheStarsAreCounted({ gameIds: [FIT], figure: FigureMother.hex() });
    await api.whenTheStarsAreCounted({ gameIds: [FIT], figure: FigureMother.square() });
    await api.whenTheStarsAreCounted({ gameIds: [FIT], figure: FigureMother.triangle() });

    api.thenTheTotalsAre(2, 3, 0);
  });

  // A list that fails adds nothing, as the map showed no stars for a game whose list failed.
  it('should_give_zero_stars_when_no_list_of_levels_answers', async () => {
    const api = new CountStarsTestingApi().givenAProgressStoreThatThrows(new Error('disk'));

    await api.whenTheStarsAreCounted({ gameIds: [FIT, SORT], figure: FigureMother.hex() });

    api.thenTheTotalsAre(0);
  });

  // A request with no game has no stars.
  it('should_give_zero_stars_when_the_request_names_no_game', async () => {
    const api = new CountStarsTestingApi();

    await api.whenTheStarsAreCounted({ gameIds: [], figure: FigureMother.hex() });

    api.thenTheTotalsAre(0);
  });
});
