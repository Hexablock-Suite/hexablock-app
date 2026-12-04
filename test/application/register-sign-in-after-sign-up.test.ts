/** @jest-environment node */
import { FailureCode } from '../../src/application/result';
import { AccountBackendTestingApi } from '../support/testing-api/account/account-backend-testing-api';

// Issue #579, case R10 (ACC-03): `Register` runs the real `ApiAccountGateway` over a transport
// double and keeps the session in the real `SessionManager` on a secure store in memory.
// The backend creates the account, and the sign-in after it gets no answer. The account exists,
// so the player must sign in, not sign up again.

describe('Register when the sign-in after the sign-up fails', () => {
  it('should_answer_sign_in_after_sign_up_failed_when_the_account_is_created_and_the_sign_in_fails', async () => {
    const api = await new AccountBackendTestingApi()
      .givenTheCallFails('sign-in', undefined)
      .whenThePlayerSignsUp();

    api
      .thenItFailsWith(FailureCode.signInAfterSignUpFailed)
      .thenTheFailureMessageIs('The sign-up created the account, but the sign-in after it failed.')
      .thenTheCallsAre('sign-up', 'sign-in')
      .thenNoSessionIsKept();
  });

  // Issue #521: a throttled sign-in after the sign-up is no throttled sign-up. The account exists.
  it('should_answer_sign_in_after_sign_up_failed_when_the_sign_in_after_the_sign_up_gets_429', async () => {
    const api = await new AccountBackendTestingApi()
      .givenTheCallFails('sign-in', 429)
      .whenThePlayerSignsUp();

    api
      .thenItFailsWith(FailureCode.signInAfterSignUpFailed)
      .thenTheCallsAre('sign-up', 'sign-in')
      .thenNoSessionIsKept();
  });
});
