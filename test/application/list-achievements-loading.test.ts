/** @jest-environment node */
import { AchievementCount } from '../../src/domain/achievements/achievement-count';
import {
  BestCountReached,
  EveryLevelWon,
  LevelsWon,
  TotalCountReached,
} from '../../src/domain/achievements/achievement-goal';
import { GameIdMother } from '../support/mothers/game-id-mother';
import { ListAchievementsLoadingTestingApi } from '../support/testing-api/achievements/list-achievements-loading-testing-api';

// `ListAchievements` loads the levels and the progress of each game once per call,
// and passes them to each goal of that game (issue #326). A goal calls no repository.
// Since #364 it loads the saved counters of each game once per call too.

const FIT = GameIdMother.fit();
const SORT = GameIdMother.sort();
const MERGE = GameIdMother.merge();

describe('ListAchievements loading', () => {
  it('should_load_each_game_once_when_two_goals_read_one_game', async () => {
    const api = await new ListAchievementsLoadingTestingApi()
      .givenTheAchievements(
        { id: 'fit-3', goal: LevelsWon.of(FIT, AchievementCount.of(3)) },
        { id: 'merge-256' },
        { id: 'sort-3', goal: LevelsWon.of(SORT, AchievementCount.of(3)) },
        { id: 'fit-all', goal: EveryLevelWon.of(FIT) },
      )
      .whenTheAchievementsAreListed();

    api
      .thenItSucceeds()
      .thenTheLevelAndProgressReadsAre(
        'levels hexa-fit',
        'progress hexa-fit',
        'levels hexa-sort',
        'progress hexa-sort',
      );
  });

  it('should_load_the_counters_of_each_game_once_when_two_goals_read_one_game', async () => {
    const api = await new ListAchievementsLoadingTestingApi()
      .givenTheAchievements(
        { id: 'merge-256', goal: BestCountReached.of(MERGE, AchievementCount.of(256)) },
        { id: 'fit-3', goal: LevelsWon.of(FIT, AchievementCount.of(3)) },
        { id: 'merge-2048', goal: BestCountReached.of(MERGE, AchievementCount.of(2048)) },
        { id: 'sort-goals', goal: TotalCountReached.of(SORT, AchievementCount.of(10)) },
      )
      .whenTheAchievementsAreListed();

    api.thenItSucceeds().thenTheCounterReadsAre('hexa-merge', 'hexa-fit', 'hexa-sort');
  });
});
