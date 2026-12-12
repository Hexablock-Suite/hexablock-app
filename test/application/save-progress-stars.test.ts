/** @jest-environment node */
import { LevelFileMother } from '../support/mothers/level-file-mother';
import { SaveProgressStarsTestingApi } from '../support/testing-api/saved-progress/save-progress-stars-testing-api';
import { fitLevelFile } from '../support/variants/hexa-fit/fit-level-file';

// Issue #579, case R7: the stars that `SaveProgress` stores for a won level (STA-01) and the
// limits of a star (STA-02 for Fit, STA-03 for Sort). Each save takes the progress model that
// the variant factory of the level gives, as the composition root does, and the real local
// repository on a store in memory. `ListLevels` reads the stored stars back over the level of
// the case (#519: `LoadProgress` gives no stars). Each level is an invented file of
// `LevelFileMother`, so no case reads a bundled level (issue #639).

describe('SaveProgress of a won level', () => {
  // The stars are cumulative: the first star needs 4 moves, the second 12 moves.
  // A play of 8 moves meets the second threshold only, so it wins no star.
  it('should_store_0_stars_when_the_play_meets_the_second_threshold_and_misses_the_first', async () => {
    const file = fitLevelFile();
    const level = {
      ...file,
      section: {
        ...file.section,
        stars: [
          { maxMoves: 4, maxElapsedMs: 120000 },
          { maxMoves: 12, maxElapsedMs: 120000 },
        ],
      },
    };

    const api = await new SaveProgressStarsTestingApi()
      .givenTheFitLevel(level)
      .whenTheWonPlayIsSaved({ levelId: 'fit-01', moves: 8, elapsedMs: 1000 });

    api.thenTheStoredStarsAre(0);
  });

  // The first star of the invented `fit-01` needs 12 moves and 120000 ms. The play keeps within
  // the moves.
  it('should_not_give_the_star_when_the_fit_time_is_1_ms_over_the_limit', async () => {
    const api = await new SaveProgressStarsTestingApi()
      .givenTheFitLevel(LevelFileMother.fit())
      .whenTheWonPlayIsSaved({ levelId: 'fit-01', moves: 3, elapsedMs: 120001 });

    api.thenTheStoredStarsAre(0);
  });

  // A play that equals the time limit meets it. The second star needs 60000 ms, so the play
  // keeps only the first star.
  it('should_give_the_star_when_the_fit_time_is_exactly_the_limit', async () => {
    const api = await new SaveProgressStarsTestingApi()
      .givenTheFitLevel(LevelFileMother.fit())
      .whenTheWonPlayIsSaved({ levelId: 'fit-01', moves: 3, elapsedMs: 120000 });

    api.thenTheStoredStarsAre(1);
  });

  // The first star of the invented `sort-01` needs 4 moves, the second 3.
  it('should_give_the_star_when_a_sort_play_uses_exactly_the_move_limit', async () => {
    const api = await new SaveProgressStarsTestingApi()
      .givenTheSortLevel(LevelFileMother.invented('sort-01'))
      .whenTheWonPlayIsSaved({ levelId: 'sort-01', moves: 4 });

    api.thenTheStoredStarsAre(1);
  });

  it('should_not_give_the_star_when_a_sort_play_uses_1_move_over_the_limit', async () => {
    const api = await new SaveProgressStarsTestingApi()
      .givenTheSortLevel(LevelFileMother.invented('sort-01'))
      .whenTheWonPlayIsSaved({ levelId: 'sort-01', moves: 5 });

    api.thenTheStoredStarsAre(0);
  });
});
