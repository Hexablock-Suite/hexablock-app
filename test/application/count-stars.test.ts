/** @jest-environment node */
import { GameProgress } from '../../src/domain/progress/game-progress';
import { LevelId } from '../../src/domain/progress/level-id';
import { ProgressRecord } from '../../src/domain/progress/progress-model';
import { Stars } from '../../src/domain/progress/stars';
import type { GameId } from '../../src/domain/shared/game-id';
import { Score } from '../../src/domain/shared/score';
import { TopologyId } from '../../src/domain/shared/topology-id';
import { GameIdMother } from '../support/mothers/game-id-mother';
import { CountStarsTestingApi } from '../support/testing-api/levels/count-stars-testing-api';

// `CountStars` gives the total of the stars that the levels of a figure keep, over the games
// of its request (STA-08, issue #712). The tests run the real `BundledLevelRepository` over the
// invented level files of `LevelFileMother`, so no case reads a bundled level (issue #639), and the
// real `LocalProgressRepository` over the in-memory `KeyValueStore`.

const FIT = GameIdMother.fit();
const SORT = GameIdMother.sort();

// The saved progress of `gameId` that keeps the stars of each level of `kept`.
function progressOf(gameId: GameId, kept: readonly (readonly [string, number])[]): GameProgress {
  const progress = GameProgress.start(gameId);
  for (const [levelId, stars] of kept) {
    progress.recordLevel(
      ProgressRecord.of({
        gameId,
        score: Score.of(0),
        levelId: LevelId.of(levelId),
        stars: Stars.of(stars),
      }),
    );
  }
  return progress;
}

describe('CountStars', () => {
  // The total adds the sum of each game, so the map owns no sum of its own.
  it('should_give_the_total_of_the_kept_stars_of_the_figure_when_levels_of_two_games_are_won', async () => {
    const api = new CountStarsTestingApi()
      .givenTheSavedProgress(
        progressOf(FIT, [
          ['fit-01', 2],
          ['fit-02', 3],
        ]),
      )
      .givenTheSavedProgress(progressOf(SORT, [['sort-01', 1]]));

    await api.whenTheStarsAreCounted({ gameIds: [FIT, SORT], figure: TopologyId.hex });

    api.thenTheTotalsAre(6);
  });

  // A level of another figure keeps its stars, but they count on its own figure only.
  it('should_leave_out_the_stars_of_another_figure_when_the_total_is_asked', async () => {
    const api = new CountStarsTestingApi().givenTheSavedProgress(
      progressOf(FIT, [
        ['fit-01', 2],
        ['fit-square-01', 3],
      ]),
    );

    await api.whenTheStarsAreCounted({ gameIds: [FIT], figure: TopologyId.hex });
    await api.whenTheStarsAreCounted({ gameIds: [FIT], figure: TopologyId.square });
    await api.whenTheStarsAreCounted({ gameIds: [FIT], figure: TopologyId.triangle });

    api.thenTheTotalsAre(2, 3, 0);
  });

  // A list that fails adds nothing, as the map showed no stars for a game whose list failed.
  it('should_give_zero_stars_when_no_list_of_levels_answers', async () => {
    const api = new CountStarsTestingApi().givenAProgressStoreThatThrows(new Error('disk'));

    await api.whenTheStarsAreCounted({ gameIds: [FIT, SORT], figure: TopologyId.hex });

    api.thenTheTotalsAre(0);
  });

  // A request with no game has no stars.
  it('should_give_zero_stars_when_the_request_names_no_game', async () => {
    const api = new CountStarsTestingApi();

    await api.whenTheStarsAreCounted({ gameIds: [], figure: TopologyId.hex });

    api.thenTheTotalsAre(0);
  });
});
