/** @jest-environment node */
import { AchievementGoalMother } from '../support/mothers/achievement-goal-mother';
import { GameIdMother } from '../support/mothers/game-id-mother';
import { SessionMother } from '../support/mothers/session-mother';
import { AchievementOwnersTestingApi } from '../support/testing-api/achievements/achievement-owners-testing-api';

// Issue #467, ACH-11: the counters of the achievements belong to the owner of the progress. The
// key of a user is `achievement-counters:<user id>:<game id>`, and the key with no user is the key
// of the player with no account. At sign-in, the anonymous counters join the account: the best
// count is the higher one, and the total is the sum. The cases run `Login` and `ListAchievements`
// over the real repositories and the real session manager, on stores in memory.

const ADA = SessionMother.ada();
const GRACE = SessionMother.grace();
const { bestCount } = AchievementGoalMother;
// «Clear 5 lines at once»: the best count of Hexa Lines reaches 5.
const FIVE_LINES = {
  id: 'lines-5',
  goal: bestCount(GameIdMother.lines(), 5),
};

describe('Achievement counters per owner', () => {
  // ACH-11: two players on one device keep their own goals.
  it('should_show_graces_goal_when_grace_logs_in_on_a_shared_device', async () => {
    const api = await new AchievementOwnersTestingApi()
      .givenTheAchievements(FIVE_LINES)
      .givenCountersOfTheAccount(ADA, 5, 9)
      .givenCountersOfTheAccount(GRACE, 2, 3)
      .givenThePlayerLoggedInAs(GRACE)
      .whenTheAchievementsAreListed();

    api.thenTheStatusesAre(false);
  });

  it('should_show_adas_goal_when_ada_logs_in_after_grace', async () => {
    const api = await new AchievementOwnersTestingApi()
      .givenTheAchievements(FIVE_LINES)
      .givenCountersOfTheAccount(ADA, 5, 9)
      .givenCountersOfTheAccount(GRACE, 2, 3)
      .givenThePlayerLoggedInAs(GRACE)
      .givenTheListedStatusesWere(false)
      .givenThePlayerLoggedInAs(ADA)
      .whenTheAchievementsAreListed();

    api
      .thenTheStatusesAre(true)
      .thenTheCountersOfTheAccountAre(ADA, { best: 5, total: 9 })
      .thenTheCountersOfTheAccountAre(GRACE, { best: 2, total: 3 });
  });

  it('should_keep_both_accounts_counters_when_ada_logs_in_after_grace', async () => {
    const api = await new AchievementOwnersTestingApi()
      .givenTheAchievements(FIVE_LINES)
      .givenCountersOfTheAccount(ADA, 5, 9)
      .givenCountersOfTheAccount(GRACE, 2, 3)
      .givenThePlayerLoggedInAs(GRACE)
      .givenTheListedStatusesWere(false)
      .whenThePlayerLogsInAs(ADA);

    api
      .thenTheCountersOfTheAccountAre(ADA, { best: 5, total: 9 })
      .thenTheCountersOfTheAccountAre(GRACE, { best: 2, total: 3 });
  });

  // A refused token keeps the owner, and a sign-out makes the owner anonymous again (#462).
  it('should_show_the_account_goals_when_a_signed_in_player_lists_achievements', async () => {
    const api = await new AchievementOwnersTestingApi()
      .givenTheAchievements(FIVE_LINES)
      .givenCountersOfTheAccount(ADA, 5, 9)
      .givenASignedInPlayer(ADA)
      .whenTheAchievementsAreListed();

    api.thenTheStatusesAre(true);
  });

  it('should_show_the_goals_of_the_anonymous_player_when_the_player_signs_out', async () => {
    const api = await new AchievementOwnersTestingApi()
      .givenTheAchievements(FIVE_LINES)
      .givenCountersOfTheAccount(ADA, 5, 9)
      .givenASignedInPlayer(ADA)
      .givenTheListedStatusesWere(true)
      .givenASignedOutPlayer()
      .whenTheAchievementsAreListed();

    api.thenTheStatusesAre(false);
  });

  // ACH-11: the first account takes the goals that the player reached with no account.
  it('should_show_the_anonymous_goals_when_the_player_has_no_account', async () => {
    const api = await new AchievementOwnersTestingApi()
      .givenTheAchievements(FIVE_LINES)
      .givenCountersWithNoAccount(5, 9)
      .whenTheAchievementsAreListed();

    api.thenTheStatusesAre(true);
  });

  it('should_keep_the_anonymous_goals_when_the_first_account_signs_in', async () => {
    const api = await new AchievementOwnersTestingApi()
      .givenTheAchievements(FIVE_LINES)
      .givenCountersWithNoAccount(5, 9)
      .givenTheListedStatusesWere(true)
      .givenThePlayerLoggedInAs(ADA)
      .whenTheAchievementsAreListed();

    api
      .thenTheStatusesAre(true)
      .thenTheCountersOfTheAccountAre(ADA, { best: 5, total: 9 })
      .thenTheCountersWithNoAccountAre(undefined);
  });

  it('should_move_the_anonymous_counters_when_the_first_account_signs_in', async () => {
    const api = await new AchievementOwnersTestingApi()
      .givenTheAchievements(FIVE_LINES)
      .givenCountersWithNoAccount(5, 9)
      .givenTheListedStatusesWere(true)
      .whenThePlayerLogsInAs(ADA);

    api
      .thenTheCountersOfTheAccountAre(ADA, { best: 5, total: 9 })
      .thenTheCountersWithNoAccountAre(undefined);
  });

  // The merge keeps the higher best count of the two sides and adds the two totals.
  it.each([
    {
      anonymous: { best: 7, total: 4 },
      account: { best: 5, total: 2 },
      merged: { best: 7, total: 6 },
    },
    {
      anonymous: { best: 3, total: 4 },
      account: { best: 5, total: 2 },
      merged: { best: 5, total: 6 },
    },
  ])(
    'should_keep_the_higher_best_and_the_sum_of_the_totals_when_both_sides_have_counters',
    async ({ anonymous, account, merged }) => {
      const api = await new AchievementOwnersTestingApi()
        .givenCountersWithNoAccount(anonymous.best, anonymous.total)
        .givenCountersOfTheAccount(ADA, account.best, account.total)
        .whenThePlayerLogsInAs(ADA);

      api
        .thenItSucceeds()
        .thenTheFailedMergesAre(0)
        .thenTheCountersOfTheAccountAre(ADA, merged)
        .thenTheCountersWithNoAccountAre(undefined);
    },
  );

  // MRG-05 (#476) for the counters: the previous owner of the device gets them, so another account
  // never does.
  it('should_give_the_anonymous_counters_to_the_previous_owner_when_another_account_signs_in', async () => {
    const api = await new AchievementOwnersTestingApi()
      .givenCountersWithNoAccount(5, 9)
      .givenASignedInPlayer(GRACE)
      .whenThePlayerLogsInAs(ADA);

    api
      .thenItSucceeds()
      .thenTheCountersOfTheAccountAre(GRACE, { best: 5, total: 9 })
      .thenTheCountersOfTheAccountAre(ADA, undefined)
      .thenTheCountersWithNoAccountAre(undefined);
  });

  it('should_fail_the_sign_in_and_keep_the_anonymous_counters_when_the_previous_owner_cannot_save_them', async () => {
    const api = await new AchievementOwnersTestingApi()
      .givenCountersWithNoAccount(5, 9)
      .givenASignedInPlayer(GRACE)
      .givenAFullDiskForTheCountersOf(GRACE)
      .whenThePlayerLogsInAs(ADA);

    api
      .thenItFailsWith('login-failed')
      .thenTheCountersWithNoAccountAre({ best: 5, total: 9 })
      .thenTheCountersOfTheAccountAre(GRACE, undefined)
      .thenTheCountersOfTheAccountAre(ADA, undefined);
  });

  // The anonymous counters go only after the merged counters are saved (#473): a failed save keeps
  // them, the sign-in works, and the next sign-in merges them again.
  it('should_keep_the_anonymous_counters_when_the_merged_counters_cannot_be_saved', async () => {
    const api = await new AchievementOwnersTestingApi()
      .givenCountersWithNoAccount(5, 9)
      .givenCountersOfTheAccount(ADA, 1, 1)
      .givenAFullDiskForTheCountersOf(ADA)
      .whenThePlayerLogsInAs(ADA);

    api
      .thenItSucceeds()
      .thenTheFailedMergesAre(1)
      .thenTheCountersWithNoAccountAre({ best: 5, total: 9 })
      .thenTheCountersOfTheAccountAre(ADA, { best: 1, total: 1 });
  });

  // MRG-06 for the counters (#467): an anonymous text that the app cannot read never blocks a
  // sign-in. The merge moves it to `unreadable-achievement-counters:<game id>` and has nothing to merge.
  it('should_sign_in_and_set_the_unreadable_counters_aside_when_a_previous_owner_exists', async () => {
    const api = await new AchievementOwnersTestingApi()
      .givenUnreadableCountersWithNoAccount('{"version":9}')
      .givenASignedInPlayer(GRACE)
      .whenThePlayerLogsInAs(ADA);

    api
      .thenItSucceeds()
      .thenTheFailedMergesAre(0)
      .thenTheSetAsideCountersAre('{"version":9}')
      .thenTheCountersWithNoAccountAre(undefined)
      .thenTheCountersOfTheAccountAre(GRACE, undefined)
      .thenTheCountersOfTheAccountAre(ADA, undefined);
  });

  it('should_sign_in_with_no_failed_merge_and_set_the_unreadable_counters_aside_when_no_previous_owner_exists', async () => {
    const api = await new AchievementOwnersTestingApi()
      .givenUnreadableCountersWithNoAccount('not json')
      .whenThePlayerLogsInAs(ADA);

    api
      .thenItSucceeds()
      .thenTheFailedMergesAre(0)
      .thenTheSetAsideCountersAre('not json')
      .thenTheCountersWithNoAccountAre(undefined)
      .thenTheCountersOfTheAccountAre(ADA, undefined);
  });

  // As for the progress, only the anonymous record is set aside: the unreadable counters of an
  // account stay where they are, the merge fails and the anonymous counters stay too.
  it('should_keep_both_counters_and_report_a_failed_merge_when_the_counters_of_the_account_cannot_be_read', async () => {
    const api = await new AchievementOwnersTestingApi()
      .givenCountersWithNoAccount(5, 9)
      .givenUnreadableCountersOfTheAccount(ADA, '{"version":9}')
      .whenThePlayerLogsInAs(ADA);

    api
      .thenItSucceeds()
      .thenTheFailedMergesAre(1)
      .thenTheStoredCountersOfTheAccountAre(ADA, '{"version":9}')
      .thenTheCountersWithNoAccountAre({ best: 5, total: 9 })
      .thenTheSetAsideCountersAre(undefined);
  });
});
