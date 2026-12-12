import type { AccountFailureCode } from '../../src/application/ports/account-gateway';
import { FailureCode } from '../../src/application/result';
import { GameIdMother } from '../support/mothers/game-id-mother';
import { SessionMother } from '../support/mothers/session-mother';
import { AccountBackendTestingApi } from '../support/testing-api/account/account-backend-testing-api';
import { AccountTestingApi } from '../support/testing-api/account/account-testing-api';
import type { AccountAction } from '../support/testing-api/wiring/account-wiring';

// APP-FR-12 (#45): the player signs up and signs in, and the app keeps the session.

const ADA = SessionMother.credentials();
const SESSION = SessionMother.ada();

// Register and Login share their rule: each one asks its operation of the gateway for the
// session and keeps it. Each one has its own failure code for an unknown failure.
describe.each<{ name: AccountAction; call: string; failed: FailureCode }>([
  { name: 'Login', call: 'login ada', failed: FailureCode.loginFailed },
  { name: 'Register', call: 'register ada', failed: FailureCode.registerFailed },
])('$name', ({ name, call, failed }) => {
  it('should_keep_the_session_and_give_it_when_the_gateway_gives_one', async () => {
    const api = await new AccountTestingApi(name)
      .givenTheBackendSignsIn(SESSION)
      .whenThePlayerAsks(ADA);

    api
      .thenItGivesTheSession(SESSION)
      .thenTheBackendCallsAre(call)
      .thenTheWrittenSessionsAre(SESSION);
  });

  it.each<AccountFailureCode>([
    FailureCode.usernameTaken,
    FailureCode.wrongCredentials,
    FailureCode.invalidCredentials,
    FailureCode.backendUnreachable,
    FailureCode.tooManyAttempts,
  ])(
    'should_give_the_code_of_the_failure_and_keep_no_session_when_the_gateway_throws_an_account_failure',
    async (code) => {
      const api = await new AccountTestingApi(name)
        .givenTheBackendRefuses(code)
        .whenThePlayerAsks(ADA);

      api.thenItFailsWith(code).thenTheCauseIsTheThrownValue().thenTheWrittenSessionsAre();
    },
  );

  it('should_give_its_own_failure_code_and_keep_no_session_when_the_gateway_throws_another_error', async () => {
    const api = await new AccountTestingApi(name)
      .givenTheGatewayThrows('GET /v1/auth/me answered 500.')
      .whenThePlayerAsks(ADA);

    api
      .thenItFailsWith(failed)
      .thenTheFailureMessageIs('GET /v1/auth/me answered 500.')
      .thenTheWrittenSessionsAre();
  });
});

// Issue #464: the gateway gives a session and the session store rejects the write. The account
// works, so the player must sign in again. A sign-up must not send the player to sign up again,
// because the name is taken by the own account.
describe('Login and Register when the session store cannot keep the session', () => {
  it('should_give_session_not_kept_when_the_sign_in_succeeds_and_the_session_store_rejects_the_write', async () => {
    const api = await new AccountTestingApi('Login')
      .givenTheBackendSignsIn(SESSION)
      .givenASessionStoreThatCannotKeepASession()
      .whenThePlayerAsks(ADA);

    api
      .thenItFailsWith(FailureCode.sessionNotKept)
      .thenTheFailureMessageIs('The secure storage is locked.')
      .thenTheWrittenSessionsAre();
  });

  it('should_give_session_not_kept_when_the_sign_up_succeeds_and_the_session_store_rejects_the_write', async () => {
    const api = await new AccountTestingApi('Register')
      .givenTheBackendSignsIn(SESSION)
      .givenASessionStoreThatCannotKeepASession()
      .whenThePlayerAsks(ADA);

    api
      .thenItFailsWith(FailureCode.sessionNotKept)
      .thenTheFailureMessageIs('The secure storage is locked.')
      .thenTheWrittenSessionsAre();
  });
});

// Judgment-day round 1, F3 and F4: at sign-in the progress played with no account merges into the
// key of the user locally, before any request, and the anonymous key is forgotten only after the
// merged progress is saved.
describe('Login and the progress played with no account', () => {
  const FIT = GameIdMother.fit();
  const LINES = GameIdMother.lines();
  const ANONYMOUS = '{"version":1,"levels":[{"score":0,"levelId":"fit-01","stars":3,"moves":3}]}';

  const signingIn = () =>
    new AccountTestingApi('Login')
      .givenTheBackendSignsIn(SESSION)
      .givenASavedProgressWithNoAccount(FIT, ANONYMOUS)
      .givenAMergeAtSignIn(FIT);

  it('should_merge_the_anonymous_progress_into_the_key_of_the_user_when_the_player_signs_in', async () => {
    const api = await signingIn().whenThePlayerAsks(ADA);

    api
      .thenItSucceeds()
      .thenTheSavedProgressOfTheAccountIs(SESSION, FIT, ANONYMOUS)
      .thenTheSavedProgressWithNoAccountIs(FIT, undefined);
  });

  it('should_adopt_the_anonymous_progress_when_the_player_signs_up', async () => {
    const api = await new AccountTestingApi('Register')
      .givenTheBackendSignsIn(SESSION)
      .givenAnonymousProgressWithHighScore(FIT, 25)
      .givenAMergeAtSignIn(FIT)
      .whenThePlayerAsks(ADA);

    api
      .thenItSucceeds()
      .thenTheAccountProgressHasHighScore(SESSION, FIT, 25)
      .thenNoAnonymousProgressRemains(FIT);
  });

  it('should_adopt_all_anonymous_game_progress_when_the_player_signs_in', async () => {
    const api = await new AccountTestingApi('Login')
      .givenTheBackendSignsIn(SESSION)
      .givenAnonymousProgressWithHighScore(FIT, 25)
      .givenAnonymousProgressWithHighScore(LINES, 25)
      .givenAMergeAtSignIn(FIT, LINES)
      .whenThePlayerAsks(ADA);

    api
      .thenItSucceeds()
      .thenTheAccountProgressHasHighScore(SESSION, FIT, 25)
      .thenNoAnonymousProgressRemains(FIT)
      .thenTheAccountProgressHasHighScore(SESSION, LINES, 25)
      .thenNoAnonymousProgressRemains(LINES)
      .thenTheFailedMergesAre(0);
  });

  it('should_succeed_and_list_the_failed_merge_when_the_merged_progress_cannot_be_saved', async () => {
    const api = await signingIn().givenAFullDisk().whenThePlayerAsks(ADA);

    api
      .thenItGivesTheSession(SESSION)
      .thenTheWrittenSessionsAre(SESSION)
      .thenTheFailedMergesAre(1)
      .thenTheSavedProgressWithNoAccountIs(FIT, ANONYMOUS);
  });

  it('should_succeed_and_list_no_failed_merge_when_the_merged_progress_is_saved', async () => {
    const api = await signingIn().whenThePlayerAsks(ADA);

    api.thenItGivesTheSession(SESSION).thenTheFailedMergesAre(0);
  });

  it('should_succeed_and_list_the_failed_merge_when_a_sign_up_cannot_save_the_merged_progress', async () => {
    const api = await new AccountTestingApi('Register')
      .givenTheBackendSignsIn(SESSION)
      .givenASavedProgressWithNoAccount(FIT, ANONYMOUS)
      .givenAMergeAtSignIn(FIT)
      .givenAFullDisk()
      .whenThePlayerAsks(ADA);

    api
      .thenItGivesTheSession(SESSION)
      .thenTheWrittenSessionsAre(SESSION)
      .thenTheFailedMergesAre(1)
      .thenTheSavedProgressWithNoAccountIs(FIT, ANONYMOUS);
  });

  it('should_merge_the_other_games_when_the_merge_of_one_game_fails', async () => {
    const api = await new AccountTestingApi('Login')
      .givenTheBackendSignsIn(SESSION)
      .givenASavedProgressWithNoAccount(FIT, ANONYMOUS)
      .givenASavedProgressWithNoAccount(LINES, ANONYMOUS)
      .givenAMergeAtSignIn(FIT, LINES)
      .givenAFullDiskForTheProgressOf(SESSION, FIT)
      .whenThePlayerAsks(ADA);

    api
      .thenItGivesTheSession(SESSION)
      .thenTheFailedMergesAre(1)
      .thenTheSavedProgressWithNoAccountIs(FIT, ANONYMOUS)
      .thenTheSavedProgressOfTheAccountIs(SESSION, LINES, ANONYMOUS)
      .thenTheSavedProgressWithNoAccountIs(LINES, undefined);
  });

  it('should_merge_the_anonymous_progress_when_the_next_sync_runs_after_a_failed_merge', async () => {
    // Published ordered exception: https://github.com/Hexablock-Suite/hexablock-app/issues/637#issuecomment-7644368753
    // Check the failed sign-in merge before retrying on the same session and store, so the later
    // sync proves recovery from that particular failure.
    const api = await signingIn().givenAFullDisk().whenThePlayerAsks(ADA);
    api.thenTheFailedMergesAre(1);
    await api.givenTheDiskWorksAgain().whenTheNextSyncRuns(FIT);

    api
      .thenTheNextSyncSucceeds()
      .thenTheSavedProgressOfTheAccountIs(SESSION, FIT, ANONYMOUS)
      .thenTheSavedProgressWithNoAccountIs(FIT, undefined);
  });
});

// Issue #496: the answer of the backend comes from outside the app. `Login` runs over the real
// `ApiAccountGateway` and a double of the transport `AccountApi`. A blank token or user id in the
// answer gives `login-failed` with the text of the check, and the app keeps no session.
describe('Login over the backend with an answer that breaks the session', () => {
  it.each([
    { token: ' ', userId: '0b6f6a4e', message: 'A session needs a token.' },
    { token: 'token-of-ada', userId: ' ', message: 'A session needs a user id.' },
  ])(
    'should_give_login_failed_and_keep_no_session_when_the_backend_answers_a_blank_token_or_user_id',
    async ({ token, userId, message }) => {
      const api = await new AccountBackendTestingApi()
        .givenTheBackendAnswers(token, userId)
        .whenThePlayerLogsIn();

      api
        .thenItFailsWith(FailureCode.loginFailed)
        .thenTheFailureMessageIs(message)
        .thenNoSessionIsKept();
    },
  );
});
