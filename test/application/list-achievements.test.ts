/** @jest-environment node */
import { AchievementGoalMother } from '../support/mothers/achievement-goal-mother';
import { AchievementProgressMother } from '../support/mothers/achievement-progress-mother';
import { GameIdMother } from '../support/mothers/game-id-mother';
import { MergeSavedGameMother } from '../support/mothers/merge-saved-game-mother';
import { ListAchievementsTestingApi } from '../support/testing-api/achievements/list-achievements-testing-api';
import { UndoneMergeAchievementsTestingApi } from '../support/testing-api/achievements/undone-merge-achievements-testing-api';

// `ListAchievements` gives each achievement of its list with its status: completed or in
// progress (issue #188). The level achievements read the saved progress of a game and the levels
// of that game. The tests run the real `BundledLevelRepository` over the invented level files of
// `LevelFileMother` (7 Fit levels and 5 Sort levels), so no case reads a bundled level
// (issue #639), and the real `LocalProgressRepository` over the in-memory `KeyValueStore`.

const FIT = GameIdMother.fit();
const SORT = GameIdMother.sort();
const LINES = GameIdMother.lines();
const MERGE = GameIdMother.merge();
const { levelsWon, everyLevelWon, bestCount, totalCount } = AchievementGoalMother;

describe('ListAchievements', () => {
  // «Win 3 levels of Hexa Fit»: three won levels complete it, two do not.
  // A level is won when the progress keeps a result of it, zero stars included (S3-12).
  it('should_complete_a_count_of_won_levels_when_the_progress_keeps_that_many_levels', async () => {
    const achievement = { id: 'fit-3', goal: levelsWon(FIT, 3) };

    const three = await new ListAchievementsTestingApi()
      .givenTheAchievements(achievement)
      .givenTheLevelsWon(FIT, ['fit-01', 'fit-02', 'fit-03'], 0)
      .whenTheAchievementsAreListed();

    three.thenTheRowsAre(['fit-3', true]);
  });

  it('should_keep_a_count_in_progress_when_fewer_levels_are_won', async () => {
    const api = await new ListAchievementsTestingApi()
      .givenTheAchievements({ id: 'fit-3', goal: levelsWon(FIT, 3) })
      .givenTheLevelsWon(FIT, ['fit-01', 'fit-02'])
      .whenTheAchievementsAreListed();
    api.thenTheRowsAre(['fit-3', false]);
  });

  // The progress of one game never counts for another game.
  it('should_keep_a_count_of_won_levels_in_progress_when_another_game_won_the_levels', async () => {
    const api = await new ListAchievementsTestingApi()
      .givenTheLevelsWon(FIT, ['fit-01', 'fit-02', 'fit-03'])
      .givenTheAchievements({ id: 'sort-3', goal: levelsWon(SORT, 3) })
      .whenTheAchievementsAreListed();

    api.thenTheRowsAre(['sort-3', false]);
  });

  // «Win every Hexa Fit level»: every level of the level repository needs a result.
  it('should_complete_every_level_won_only_when_each_level_of_the_game_is_won', async () => {
    const api = await new ListAchievementsTestingApi()
      .givenTheAchievements({ id: 'fit-all', goal: everyLevelWon(FIT) })
      .givenEveryLevelFileWonInThreeMoves(FIT)
      .whenTheAchievementsAreListed();

    api.thenTheRowsAre(['fit-all', true]);
  });

  it('should_keep_every_level_won_in_progress_when_only_some_levels_are_won', async () => {
    const api = await new ListAchievementsTestingApi()
      .givenTheAchievements(
        { id: 'fit-all', goal: everyLevelWon(FIT) },
        { id: 'lines-all', goal: everyLevelWon(LINES) },
      )
      .givenTheLevelsWon(FIT, ['fit-01', 'fit-03'])
      .whenTheAchievementsAreListed();
    api.thenTheRowsAre(['fit-all', false], ['lines-all', false]);
  });

  // With no level, the achievement of all levels is never reached (ACH-02). The level files hold
  // no level of Hexa Lines, so «every level file won» saves no result.
  it('should_keep_every_level_won_in_progress_when_the_game_has_no_level', async () => {
    const api = await new ListAchievementsTestingApi()
      .givenTheAchievements({ id: 'lines-all', goal: everyLevelWon(LINES) })
      .givenEveryLevelFileWonInThreeMoves(LINES)
      .whenTheAchievementsAreListed();

    api.thenTheLevelFilesCounted(0).thenTheRowsAre(['lines-all', false]);
  });

  // ACH-09: an achievement with no goal waits for the game event that gives its data, so it stays
  // in progress.
  it('should_leave_an_achievement_with_no_goal_in_progress_when_the_achievements_are_listed', async () => {
    const api = await new ListAchievementsTestingApi()
      .givenTheLevelsWon(FIT, ['fit-01', 'fit-02', 'fit-03'])
      .givenTheAchievements({ id: 'merge-256' })
      .whenTheAchievementsAreListed();

    api.thenTheRowsAre(['merge-256', false]);
  });

  it('should_keep_the_order_of_the_achievements_when_they_are_listed', async () => {
    const api = await new ListAchievementsTestingApi()
      .givenTheLevelsWon(FIT, ['fit-01', 'fit-02', 'fit-03'])
      .givenTheAchievements(
        { id: 'merge-256' },
        { id: 'fit-3', goal: levelsWon(FIT, 3) },
        { id: 'sort-goals' },
      )
      .whenTheAchievementsAreListed();

    api.thenTheListedIdsAre('merge-256', 'fit-3', 'sort-goals');
  });

  // The goals of the counters read the saved counters of their game (issue #364): a best count
  // and a total. The counters of one game never count for another game.
  const COUNTED = [
    { id: 'merge-256', goal: bestCount(MERGE, 256) },
    { id: 'merge-2048', goal: bestCount(MERGE, 2048) },
    { id: 'sort-goals', goal: totalCount(SORT, 10) },
    { id: 'lines-combo', goal: bestCount(LINES, 3) },
  ];

  it('should_keep_the_goals_of_the_counters_in_progress_when_no_counters_are_saved', async () => {
    const api = await new ListAchievementsTestingApi()
      .givenTheAchievements(...COUNTED)
      .whenTheAchievementsAreListed();

    api.thenTheRowsAre(
      ['merge-256', false],
      ['merge-2048', false],
      ['sort-goals', false],
      ['lines-combo', false],
    );
  });

  it('should_complete_a_goal_of_the_counters_when_the_saved_counters_of_its_game_reach_its_count', async () => {
    const api = await new ListAchievementsTestingApi()
      .givenTheAchievements(...COUNTED)
      .givenTheSavedCounters(AchievementProgressMother.counters(MERGE, 256, 10))
      .whenTheAchievementsAreListed();

    api.thenTheRowsAre(
      ['merge-256', true],
      ['merge-2048', false],
      ['sort-goals', false],
      ['lines-combo', false],
    );
  });

  it('should_fail_with_list_failed_when_the_counter_repository_throws', async () => {
    const api = await new ListAchievementsTestingApi()
      .givenTheAchievements({
        id: 'sort-goals',
        goal: totalCount(SORT, 10),
      })
      .givenTheLevelsWon(FIT, [])
      .givenACounterStoreThatCannotBeRead()
      .whenTheAchievementsAreListed();

    api.thenItFailsWith('list-failed').thenTheFailureMessageIs('The counters are gone.');
  });

  it('should_fail_with_list_failed_when_the_progress_repository_throws', async () => {
    const api = await new ListAchievementsTestingApi()
      .givenTheAchievements({ id: 'fit-3', goal: levelsWon(FIT, 3) })
      .givenAProgressStoreThatCannotBeRead()
      .whenTheAchievementsAreListed();

    api.thenItFailsWith('list-failed').thenTheFailureMessageIs('The store is gone.');
  });
});

// ACH-07 of section 12 of `docs/REQUIREMENTS.md` (issue #577): an undo takes no count back,
// because an event is a fact that happened (decision 26). Each case continues a saved Merge game of
// the composition root over a store in memory, so `ApplyMove`, `UndoMove`, the counter listener and
// `ListAchievements` are the ones of the root.
describe('ACH-07 an undo takes no count back', () => {
  // The saved game stands one slide before its first tile of 256, the tile of `merge-256`.
  it('should_reach_the_achievement_when_a_slide_makes_its_tile', async () => {
    const api = await new UndoneMergeAchievementsTestingApi()
      .givenTheSavedMergeGame(MergeSavedGameMother.oneSlideBeforeATileOf256())
      .whenASlideForwardOnQIsPlayed();

    api.thenItSucceeds().thenTheCompletedAchievementsAre(['merge-256']);
  });

  // The undo takes the tile of 256 back, and the root still lists the achievement as reached.
  it('should_keep_the_achievement_reached_when_the_merge_that_reached_it_is_undone', async () => {
    const api = await new UndoneMergeAchievementsTestingApi()
      .givenTheSavedMergeGame(MergeSavedGameMother.oneSlideBeforeATileOf256())
      .givenAPlayedSlideForwardOnQ()
      .whenTheSlideIsUndone();

    api.thenItSucceeds().thenTheCompletedAchievementsAre(['merge-256']);
  });
});
