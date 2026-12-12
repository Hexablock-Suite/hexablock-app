/** @jest-environment node */
import { AchievementCount } from '../../src/domain/achievements/achievement-count';
import {
  BestCountReached,
  EveryLevelWon,
  LevelsWon,
  TotalCountReached,
} from '../../src/domain/achievements/achievement-goal';
import { HexAxis } from '../../src/domain/engine/geometry/hex-topology';
import { AchievementProgressMother } from '../support/mothers/achievement-progress-mother';
import { GameIdMother } from '../support/mothers/game-id-mother';
import { MergeMoveMother } from '../support/mothers/move-merge-mother';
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

describe('ListAchievements', () => {
  // «Win 3 levels of Hexa Fit»: three won levels complete it, two do not.
  // A level is won when the progress keeps a result of it, zero stars included (S3-12).
  it('should_complete_a_count_of_won_levels_when_the_progress_keeps_that_many_levels', async () => {
    const achievement = { id: 'fit-3', goal: LevelsWon.of(FIT, AchievementCount.of(3)) };

    const two = await new ListAchievementsTestingApi()
      .givenTheAchievements(achievement)
      .givenTheLevelsWon(FIT, ['fit-01', 'fit-02'])
      .whenTheAchievementsAreListed();
    const three = await new ListAchievementsTestingApi()
      .givenTheAchievements(achievement)
      .givenTheLevelsWon(FIT, ['fit-01', 'fit-02', 'fit-03'], 0)
      .whenTheAchievementsAreListed();

    two.thenTheRowsAre(['fit-3', false]);
    three.thenTheRowsAre(['fit-3', true]);
  });

  // The progress of one game never counts for another game.
  it('should_keep_a_count_of_won_levels_in_progress_when_another_game_won_the_levels', async () => {
    const api = await new ListAchievementsTestingApi()
      .givenTheLevelsWon(FIT, ['fit-01', 'fit-02', 'fit-03'])
      .givenTheAchievements({ id: 'sort-3', goal: LevelsWon.of(SORT, AchievementCount.of(3)) })
      .whenTheAchievementsAreListed();

    api.thenTheRowsAre(['sort-3', false]);
  });

  // «Win every Hexa Fit level»: every level of the level repository needs a result.
  // A game with no levels never completes it.
  it('should_complete_every_level_won_only_when_each_level_of_the_game_is_won', async () => {
    const achievements = [
      { id: 'fit-all', goal: EveryLevelWon.of(FIT) },
      { id: 'lines-all', goal: EveryLevelWon.of(LINES) },
    ];

    const some = await new ListAchievementsTestingApi()
      .givenTheAchievements(...achievements)
      .givenTheLevelsWon(FIT, ['fit-01', 'fit-03'])
      .whenTheAchievementsAreListed();
    const every = await new ListAchievementsTestingApi()
      .givenTheAchievements(...achievements)
      .givenEveryLevelFileWonInThreeMoves(FIT)
      .whenTheAchievementsAreListed();

    some.thenTheRowsAre(['fit-all', false], ['lines-all', false]);
    every.thenTheRowsAre(['fit-all', true], ['lines-all', false]);
  });

  // With no level, the achievement of all levels is never reached (ACH-02). The level files hold
  // no level of Hexa Lines, so «every level file won» saves no result.
  it('should_keep_every_level_won_in_progress_when_the_game_has_no_level', async () => {
    const api = await new ListAchievementsTestingApi()
      .givenTheAchievements({ id: 'lines-all', goal: EveryLevelWon.of(LINES) })
      .givenEveryLevelFileWonInThreeMoves(LINES)
      .whenTheAchievementsAreListed();

    api.thenTheLevelFilesCounted(0).thenTheRowsAre(['lines-all', false]);
  });

  // An achievement with no goal waits for the game event that gives its data, so it stays
  // in progress. The list keeps the order of the achievements and their ids.
  it('should_keep_the_order_and_leave_an_achievement_with_no_goal_in_progress_when_listed', async () => {
    const api = await new ListAchievementsTestingApi()
      .givenTheLevelsWon(FIT, ['fit-01', 'fit-02', 'fit-03'])
      .givenTheAchievements(
        { id: 'merge-256' },
        { id: 'fit-3', goal: LevelsWon.of(FIT, AchievementCount.of(3)) },
        { id: 'sort-goals' },
      )
      .whenTheAchievementsAreListed();

    api.thenTheRowsAre(['merge-256', false], ['fit-3', true], ['sort-goals', false]);
  });

  // The goals of the counters read the saved counters of their game (issue #364): a best count
  // and a total. The counters of one game never count for another game.
  it('should_complete_a_goal_of_the_counters_when_the_saved_counters_of_its_game_reach_its_count', async () => {
    const api = new ListAchievementsTestingApi()
      .givenTheAchievements(
        { id: 'merge-256', goal: BestCountReached.of(MERGE, AchievementCount.of(256)) },
        { id: 'merge-2048', goal: BestCountReached.of(MERGE, AchievementCount.of(2048)) },
        { id: 'sort-goals', goal: TotalCountReached.of(SORT, AchievementCount.of(10)) },
        { id: 'lines-combo', goal: BestCountReached.of(LINES, AchievementCount.of(3)) },
      )
      .givenTheLevelsWon(FIT, []);

    await api.whenTheAchievementsAreListed();
    api.thenTheRowsAre(
      ['merge-256', false],
      ['merge-2048', false],
      ['sort-goals', false],
      ['lines-combo', false],
    );
    await api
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
        goal: TotalCountReached.of(SORT, AchievementCount.of(10)),
      })
      .givenTheLevelsWon(FIT, [])
      .givenACounterStoreThatCannotBeRead()
      .whenTheAchievementsAreListed();

    api.thenItFailsWith('list-failed').thenTheFailureMessageIs('The counters are gone.');
  });

  it('should_fail_with_list_failed_when_the_progress_repository_throws', async () => {
    const api = await new ListAchievementsTestingApi()
      .givenTheAchievements({ id: 'fit-3', goal: LevelsWon.of(FIT, AchievementCount.of(3)) })
      .givenAProgressStoreThatCannotBeRead()
      .whenTheAchievementsAreListed();

    api.thenItFailsWith('list-failed').thenTheFailureMessageIs('The store is gone.');
  });
});

// ACH-07 of section 12 of `docs/REQUIREMENTS.md` (issue #577): an undo takes no count back,
// because an event is a fact that happened (decision 26). The case plays the Merge game of the
// composition root over a store in memory, so `ApplyMove`, `UndoMove`, the counter listener and
// `ListAchievements` are the ones of the root.
describe('ACH-07 an undo takes no count back', () => {
  // The slide merges two tiles of 128 into a tile of 256 and reaches `merge-256`. The undo gives
  // the two tiles back, and the root still lists the achievement as reached.
  it('should_keep_the_achievement_reached_when_the_merge_that_reached_it_is_undone', async () => {
    const api = await new UndoneMergeAchievementsTestingApi()
      .givenTheMergeGameOfTheRootThatStartsWith(
        MergeMoveMother.boardOf(
          [
            [0, 0, 128],
            [1, 0, 128],
          ],
          3,
        ),
      )
      .givenAPlayedSlide(MergeMoveMother.forward(HexAxis.q))
      .whenTheSlideIsUndone();

    api.thenItSucceeds().thenTheCompletedAchievementsAre(['merge-256'], ['merge-256']);
  });
});
