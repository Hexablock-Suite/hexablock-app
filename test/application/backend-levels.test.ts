/** @jest-environment node */
import { EveryLevelWon } from '../../src/domain/achievements/achievement-goal';
import { GameIdMother } from '../support/mothers/game-id-mother';
import { ProgressMother } from '../support/mothers/progress-mother';
import { ListAchievementsTestingApi } from '../support/testing-api/achievements/list-achievements-testing-api';
import { BackendLevelsTestingApi } from '../support/testing-api/levels/backend-levels-testing-api';
import { fitLevelFile } from '../support/variants/hexa-fit/fit-level-file';

// Issue #48: a level that only the backend has adds a level to its game (DS-11). Two rules read
// the list of the levels of a game: the chain of open levels (S3-12) and the goal of `fit-all`,
// which asks for every level of the game. The tests pin both with the backend level `fit-16`
// after the 15 bundled hex levels of Fit. The rules read the list that the repository holds when
// the use case runs, so the backend has answered before each use case runs.

const FIT = GameIdMother.fit();
const BACKEND_LEVEL = { ...fitLevelFile(), levelId: 'fit-16', order: 16 };

describe('backend levels in the use cases', () => {
  // S3-12: the backend level follows the order of its game, so it opens after level 15.
  it('should_open_the_backend_level_only_when_the_level_before_it_is_won', async () => {
    const api = new BackendLevelsTestingApi().givenTheBackendHasTheLevel(BACKEND_LEVEL);

    await api.whenTheLevelsAreListed();
    await api.givenTheSavedProgress(ProgressMother.won(FIT, 1, 'fit-15')).whenTheLevelsAreListed();

    api.thenTheFirstListHasLevels(16).thenTheLastLevelsAre(['fit-16', true], ['fit-16', false]);
  });

  // `fit-all` asks for every level of the game, so the backend level counts too.
  it('should_reach_fit_all_only_when_the_backend_level_is_won_too', async () => {
    const api = new ListAchievementsTestingApi()
      .givenTheBackendHasTheLevel(BACKEND_LEVEL)
      .givenTheAchievements({ id: 'fit-all', goal: EveryLevelWon.of(FIT) });

    await api.givenEveryBundledLevelWon(FIT, 1).whenTheAchievementsAreListed();
    await api.givenEveryBundledLevelWon(FIT, 1, 'fit-16').whenTheAchievementsAreListed();

    api
      .thenTheBundledLevelsCounted(21)
      .thenTheSummariesAre(
        [{ id: 'fit-all', completed: false }],
        [{ id: 'fit-all', completed: true }],
      );
  });
});
