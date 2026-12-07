/** @jest-environment node */
import { SessionMother } from '../support/mothers/session-mother';
import { PreviousOwnerTestingApi } from '../support/testing-api/account/previous-owner-testing-api';

// Issue #476 (MRG-05, D27): the progress that a player saved with no account goes to the previous
// owner of the device, never to the account that signs in next. The cases enter through `Login`,
// with the real session manager and the real local repository over stores in memory.

const ADA = SessionMother.ada();
const GRACE = SessionMother.grace();

describe('the anonymous progress and the previous owner of the device (MRG-05)', () => {
  it('should_give_the_new_account_none_of_the_progress_when_a_version_1_session_of_another_user_is_stored', async () => {
    const api = await new PreviousOwnerTestingApi()
      .givenAScoreWithNoAccount(50)
      .givenAVersionOneSessionOf(GRACE)
      .whenThePlayerLogsIn();

    api
      .thenItSucceeds()
      .thenTheKeptSessionIs(ADA)
      .thenTheScoreOfTheAccountIs(ADA, undefined)
      .thenTheScoreOfTheAccountIs(GRACE, 50)
      .thenTheAnonymousProgressIs(false);
  });

  it('should_keep_the_progress_under_the_previous_owner_when_another_user_signs_in', async () => {
    const api = await new PreviousOwnerTestingApi()
      .givenAnAccountWithScore(GRACE, 20)
      .givenAScoreWithNoAccount(50)
      .givenAKeptSession(GRACE)
      .whenThePlayerLogsIn();

    api
      .thenItSucceeds()
      .thenTheKeptSessionIs(ADA)
      .thenTheScoreOfTheAccountIs(ADA, undefined)
      .thenTheScoreOfTheAccountIs(GRACE, 50)
      .thenTheAnonymousProgressIs(false);
  });

  it('should_fail_and_write_no_session_when_the_merge_into_the_previous_owner_fails', async () => {
    const api = await new PreviousOwnerTestingApi()
      .givenAScoreWithNoAccount(50)
      .givenAKeptSession(GRACE)
      .givenAStoreThatRefusesWrites()
      .whenThePlayerLogsIn();

    api
      .thenItFailsWith('login-failed')
      .thenTheKeptSessionIs(GRACE)
      .thenTheScoreOfTheAccountIs(ADA, undefined)
      .thenTheAnonymousProgressIs(true);
  });

  it('should_merge_the_anonymous_progress_into_the_account_when_the_device_has_no_previous_owner', async () => {
    const api = await new PreviousOwnerTestingApi()
      .givenAScoreWithNoAccount(50)
      .whenThePlayerLogsIn();

    api
      .thenItSucceeds()
      .thenTheKeptSessionIs(ADA)
      .thenTheScoreOfTheAccountIs(ADA, 50)
      .thenTheAnonymousProgressIs(false);
  });

  it('should_fail_and_keep_the_anonymous_progress_when_the_read_of_the_previous_owner_fails', async () => {
    const api = await new PreviousOwnerTestingApi()
      .givenAScoreWithNoAccount(50)
      .givenAKeptSession(GRACE)
      .givenASecureStorageThatRefusesTheNextRead()
      .whenThePlayerLogsIn();

    api
      .thenItFailsWith('login-failed')
      .thenTheKeptSessionIs(GRACE)
      .thenTheScoreOfTheAccountIs(ADA, undefined)
      .thenTheScoreOfTheAccountIs(GRACE, undefined)
      .thenTheAnonymousProgressIs(true);
  });

  it('should_merge_the_anonymous_progress_into_the_account_when_the_kept_session_cannot_be_parsed', async () => {
    const api = await new PreviousOwnerTestingApi()
      .givenAScoreWithNoAccount(50)
      .givenAKeptSessionThatCannotBeParsed()
      .whenThePlayerLogsIn();

    api
      .thenItSucceeds()
      .thenTheKeptSessionIs(ADA)
      .thenTheScoreOfTheAccountIs(ADA, 50)
      .thenTheAnonymousProgressIs(false);
  });
});
