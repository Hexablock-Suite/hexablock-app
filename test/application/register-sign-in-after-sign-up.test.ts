/** @jest-environment node */
import type { AccountApi } from '../../src/adapters/api/account-api';
import { ApiAccountGateway } from '../../src/adapters/api/api-account-gateway';
import { ApiDtoMapper } from '../../src/adapters/api/api-dto-mapper';
import { ApiFailure } from '../../src/adapters/api/api-failure';
import { SessionManager } from '../../src/adapters/session-manager';
import { Register } from '../../src/application/account/register';
import { InMemorySecretStore } from '../support/adapters/in-memory-secret-store';
import { errorOf } from '../support/application/game-use-cases';

// Issue #579, case R10 (ACC-03): `Register` runs the real `ApiAccountGateway` over a transport
// double and keeps the session in the real `SessionManager` on a secure store in memory.
// The backend creates the account, and the sign-in after it gets no answer. The account exists,
// so the player must sign in, not sign up again.

const ADA = { username: 'ada', password: 'correct horse battery' };

// A transport whose sign-up succeeds and whose sign-in gets no answer. It records each call.
function signUpOnly(): AccountApi & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    signUp: async () => {
      calls.push('sign-up');
    },
    signIn: async () => {
      calls.push('sign-in');
      throw new ApiFailure(undefined, 'POST /v1/auth/login got no answer.');
    },
    currentUser: async () => {
      calls.push('current-user');
      throw new ApiFailure(undefined, 'GET /v1/auth/me got no answer.');
    },
  };
}

describe('Register when the sign-in after the sign-up fails', () => {
  it('should_answer_sign_in_after_sign_up_failed_when_the_account_is_created_and_the_sign_in_fails', async () => {
    const api = signUpOnly();
    const sessions = new SessionManager(new InMemorySecretStore());
    const register = new Register(new ApiAccountGateway(api, new ApiDtoMapper()), sessions);

    const error = errorOf(await register.execute(ADA));

    expect([error.code, error.message]).toEqual([
      'sign-in-after-sign-up-failed',
      'The sign-up created the account, but the sign-in after it failed.',
    ]);
    expect(api.calls).toEqual(['sign-up', 'sign-in']);
    await expect(sessions.read()).resolves.toBeUndefined();
  });
});
