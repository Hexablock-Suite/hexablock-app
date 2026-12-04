/** @jest-environment node */
import { FailureCode } from '../../src/application/result';
import { SessionMother } from '../support/mothers/session-mother';
import { SignOutTestingApi } from '../support/testing-api/account/sign-out-testing-api';

// Issue #462 (APP-FR-12, D27, OWN-03): the app reads the stored session, and a sign-out forgets
// the session and the owner of the progress. The cases run `LoadAccount` and `SignOut` over the
// real `SessionManager` on a secure store in memory.

const ADA = SessionMother.ada();
const ADA_ID = SessionMother.adaId();

describe('LoadAccount', () => {
  it('should_give_the_username_of_the_session_when_a_player_signed_in', async () => {
    const api = await new SignOutTestingApi()
      .givenAPlayerWhoSignedInAs('Ada')
      .whenTheAccountStateIsRead();

    api.thenItSucceeds().thenTheSignedInNameIs('Ada');
  });

  // A session of an app before #462: version 1 of #45 and version 2 of #46 keep no username.
  it.each([1, 2])(
    'should_give_a_signed_in_state_with_no_name_when_the_session_was_saved_without_a_username',
    async (version) => {
      const api = await new SignOutTestingApi()
        .givenTheDeviceKeepsTheSessionText(
          JSON.stringify({ version, userId: ADA_ID, token: 'token-of-ada' }),
        )
        .whenTheAccountStateIsRead();

      api.thenItSucceeds().thenTheSignedInNameIs(undefined);
    },
  );

  it('should_give_no_player_when_no_player_signed_in', async () => {
    const api = await new SignOutTestingApi().whenTheAccountStateIsRead();

    api.thenItSucceeds().thenNoPlayerIsSignedIn();
  });

  it('should_give_load_failed_when_the_kept_session_cannot_be_read', async () => {
    const api = await new SignOutTestingApi()
      .givenTheDeviceKeepsTheSessionText('not json')
      .whenTheAccountStateIsRead();

    api.thenItFailsWith(FailureCode.loadFailed);
  });
});

describe('SignOut', () => {
  it('should_read_no_session_and_give_the_anonymous_owner_when_the_player_signs_out', async () => {
    const api = await new SignOutTestingApi().givenAKeptSession(ADA).whenThePlayerSignsOut();

    api.thenItSucceeds().thenNoSessionIsKept().thenTheOwnerIsAnonymous();
  });

  it('should_keep_the_account_progress_unchanged_when_a_result_is_saved_after_a_sign_out', async () => {
    const api = await new SignOutTestingApi()
      .givenAKeptSession(ADA)
      .givenASavedScore(100)
      .whenThePlayerSignsOut();

    await api.whenAResultIsSaved(900);

    await api.thenTheStoredHighScoresAre(ADA_ID, { account: 100, anonymous: 900 });
  });

  it('should_show_the_account_progress_again_when_the_account_signs_in_after_a_sign_out', async () => {
    const api = await new SignOutTestingApi()
      .givenAKeptSession(ADA)
      .givenASavedScore(100)
      .whenThePlayerSignsOut();

    await api.whenThePlayerLogsIn();
    await api.whenTheHighScoreIsLoaded();

    api.thenTheOwnerIs(ADA_ID).thenTheShownHighScoreIs(100);
  });

  it('should_give_sign_out_failed_and_keep_the_session_when_the_store_refuses_the_removal', async () => {
    const api = await new SignOutTestingApi()
      .givenAKeptSession(ADA)
      .givenASecureStorageThatRefusesRemovals()
      .whenThePlayerSignsOut();

    api.thenItFailsWith(FailureCode.signOutFailed).thenASessionIsKept().thenTheOwnerIs(ADA_ID);
  });

  // `SessionAspect` clears a refused token and keeps the owner. A clear that runs during a
  // sign-out must not write the owner back.
  it('should_keep_no_owner_when_the_backend_refuses_the_token_during_a_sign_out', async () => {
    const api = await new SignOutTestingApi()
      .givenAKeptSession(ADA)
      .givenASavedScore(100)
      .givenTheBackendRefusesTheToken()
      .whenThePlayerSignsOutWhileTheRefusedTokenIsCleared();

    api.thenItSucceeds().thenNoSessionIsKept().thenTheOwnerIsAnonymous();
  });
});

describe('SessionAspect over the real session store', () => {
  it('should_keep_the_owner_when_the_backend_refuses_the_token', async () => {
    const api = await new SignOutTestingApi()
      .givenAKeptSession(ADA)
      .givenASavedScore(100)
      .givenTheBackendRefusesTheToken()
      .whenTheProgressSyncs();

    api.thenItFailsWith(FailureCode.sessionExpired).thenNoSessionIsKept().thenTheOwnerIs(ADA_ID);
  });
});
