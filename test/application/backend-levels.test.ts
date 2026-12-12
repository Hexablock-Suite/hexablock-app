/** @jest-environment node */
import { AchievementGoalMother } from '../support/mothers/achievement-goal-mother';
import { GameIdMother } from '../support/mothers/game-id-mother';
import { ProgressMother } from '../support/mothers/progress-mother';
import { ListAchievementsTestingApi } from '../support/testing-api/achievements/list-achievements-testing-api';
import { BackendLevelsTestingApi } from '../support/testing-api/levels/backend-levels-testing-api';
import { fitLevelFile } from '../support/variants/hexa-fit/fit-level-file';

// Issue #48: a level that only the backend has adds a level to its game (DS-11). Two rules read
// the list of the levels of a game: the chain of open levels (S3-12) and the goal of `fit-all`,
// which asks for every level of the game. The tests pin both with the backend level `fit-04`
// after the 3 hex levels of Fit of the bundled repository. That repository holds the invented
// level files of `LevelFileMother`, so no case reads a bundled level (issue #639). The rules read
// the list that the repository holds when the use case runs, so the backend has answered before
// each use case runs.

const FIT = GameIdMother.fit();
const { everyLevelWon } = AchievementGoalMother;
const BACKEND_LEVEL = { ...fitLevelFile(), levelId: 'fit-04', order: 4 };

describe('backend levels in the use cases', () => {
  // S3-12: the backend level follows the order of its game, so it opens after level 3.
  // Published ordered exception: https://github.com/Hexablock-Suite/hexablock-app/issues/637#issuecomment-7644849633
  // The second reading follows the first on the same instance after progress changes.
  it('should_open_the_backend_level_only_when_the_level_before_it_is_won', async () => {
    const api = new BackendLevelsTestingApi().givenTheBackendHasTheLevel(BACKEND_LEVEL);

    await api.whenTheLevelsAreListed();
    await api.givenTheSavedProgress(ProgressMother.won(FIT, 1, 'fit-03')).whenTheLevelsAreListed();

    api.thenTheFirstListHasLevels(4).thenTheLastLevelsAre(['fit-04', true], ['fit-04', false]);
  });

  // `fit-all` asks for every level of the game, so the backend level counts too.
  // Published ordered exception: https://github.com/Hexablock-Suite/hexablock-app/issues/637#issuecomment-7644849633
  // Both readings use the same instance, before and after the backend level is won.
  it('should_reach_fit_all_only_when_the_backend_level_is_won_too', async () => {
    const api = new ListAchievementsTestingApi()
      .givenTheBackendHasTheLevel(BACKEND_LEVEL)
      .givenTheAchievements({ id: 'fit-all', goal: everyLevelWon(FIT) });

    await api.givenEveryLevelFileWon(FIT, 1).whenTheAchievementsAreListed();
    await api.givenEveryLevelFileWon(FIT, 1, 'fit-04').whenTheAchievementsAreListed();

    api
      .thenTheLevelFilesCounted(7)
      .thenTheSummariesAre(
        [{ id: 'fit-all', completed: false }],
        [{ id: 'fit-all', completed: true }],
      );
  });
});
