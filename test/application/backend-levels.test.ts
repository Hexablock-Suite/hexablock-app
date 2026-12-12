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

const withTheBackendLevel = () =>
  new BackendLevelsTestingApi().givenTheBackendHasTheLevel(BACKEND_LEVEL);

describe('backend levels in the use cases', () => {
  it('should_add_the_backend_level_to_the_list_when_the_backend_has_a_new_level', async () => {
    const api = await withTheBackendLevel().whenTheLevelsAreListed();

    api.thenTheListHasLevels(4);
  });

  // S3-12: the backend level follows the order of its game, so it opens after level 3.
  it('should_lock_the_backend_level_when_the_level_before_it_is_not_won', async () => {
    const api = await withTheBackendLevel().whenTheLevelsAreListed();

    api.thenTheLastLevelIsLocked('fit-04');
  });

  it('should_open_the_backend_level_only_when_the_level_before_it_is_won', async () => {
    const api = await withTheBackendLevel()
      .givenTheSavedProgress(ProgressMother.won(FIT, 1, 'fit-03'))
      .whenTheLevelsAreListed();

    api.thenTheLastLevelIsNotLocked('fit-04');
  });

  // `fit-all` asks for every level of the game, so the backend level counts too.
  it('should_not_reach_fit_all_when_the_backend_level_is_not_won', async () => {
    const api = await new ListAchievementsTestingApi()
      .givenTheBackendHasTheLevel(BACKEND_LEVEL)
      .givenTheAchievements({ id: 'fit-all', goal: everyLevelWon(FIT) })
      .givenEveryLevelFileWon(FIT, 1)
      .whenTheAchievementsAreListed();

    api.thenTheSummariesAre([{ id: 'fit-all', completed: false }]);
  });

  it('should_reach_fit_all_when_the_backend_level_is_won_too', async () => {
    const api = await new ListAchievementsTestingApi()
      .givenTheBackendHasTheLevel(BACKEND_LEVEL)
      .givenTheAchievements({ id: 'fit-all', goal: everyLevelWon(FIT) })
      .givenEveryLevelFileWon(FIT, 1, 'fit-04')
      .whenTheAchievementsAreListed();

    api.thenTheSummariesAre([{ id: 'fit-all', completed: true }]);
  });
});
