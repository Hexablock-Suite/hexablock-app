import { ApiAccountGateway } from '../../src/adapters/api/api-account-gateway';
import { ApiDtoMapper } from '../../src/adapters/api/api-dto-mapper';
import { SessionManager } from '../../src/adapters/session-manager';
import type { Credentials } from '../../src/application/ports/credentials';
import { FailureCode } from '../../src/application/result';
import { Session } from '../../src/application/ports/session';
import { createApiClient } from '../../src/infrastructure/api/client';
import { InMemorySecretStore } from '../support/adapters/in-memory-secret-store';
import { errorOf, valueOf } from '../support/application/game-use-cases';
import type { FakeRoutes } from '../support/fake-backend';
import { fakeFetch, useFakeFetch, type FakeFetch } from '../support/fake-fetch';
import {
  type AccountAction,
  accountUseCasesOver,
} from '../support/testing-api/wiring/account-wiring';

// The Done-when line of #45 (APP-FR-12): «After sign-in, a sync request carries the token».
// The sync of #46 does not exist yet, so `GET /v1/auth/me` stands for it: the backend guards it
// with the token, as it guards the sync. The tests run the public use cases over the real gateway,
// the real HTTP client and the real session manager. A fake fetch answers as the backend does;
// the pact of test/contract/ checks the same requests against hexablock-api.

const ADA: Credentials = { username: 'ada', password: 'correct horse battery' };
const TOKEN = 'token-of-the-sign-in';
const USER = '0b6f6a4e-1c2d-4e5f-8a9b-0c1d2e3f4a5b';
const BACKEND = 'http://backend.test';

// A backend that signs ada in and answers `GET /v1/auth/me` only for the token of the sign-in.
const ADA_BACKEND: FakeRoutes = {
  '/v1/auth/register': { status: 201, body: {} },
  '/v1/auth/login': (request) =>
    JSON.parse(request.body).password === ADA.password
      ? { status: 200, body: { accessToken: TOKEN } }
      : { status: 401, body: { statusCode: 401 } },
  '/v1/auth/me': (request) =>
    request.headers.authorization === `Bearer ${TOKEN}`
      ? { status: 200, body: { userId: USER } }
      : { status: 401, body: { statusCode: 401 } },
};

describe('sign-in against the backend', () => {
  let backend: FakeFetch;
  let spy: jest.SpyInstance;

  beforeEach(() => {
    backend = fakeFetch(ADA_BACKEND);
    spy = useFakeFetch(backend);
  });

  afterEach(() => {
    spy.mockRestore();
  });

  const accounts = () => new ApiAccountGateway(createApiClient(BACKEND), new ApiDtoMapper());
  const calls = () => backend.requests.map(({ method, url }) => `${method} ${url}`);

  // Signs the player in or up with `action`, and gives the answer and the secure store of the device.
  async function after(action: AccountAction, credentials: Credentials) {
    const secrets = new InMemorySecretStore();
    const useCases = accountUseCasesOver(accounts(), new SessionManager(secrets));
    return { result: await useCases[action].execute(credentials), secrets };
  }

  const ACTIONS: AccountAction[] = ['Login', 'Register'];

  it.each(ACTIONS)(
    'should_answer_the_session_of_the_account_when_the_player_signs_in_or_signs_up',
    async (action) => {
      const { result } = await after(action, ADA);

      expect(valueOf(result).session).toEqual(new Session(TOKEN, USER, ADA.username));
    },
  );

  it.each(ACTIONS)(
    'should_send_the_token_of_the_sign_in_when_the_app_asks_the_backend_for_the_signed_in_account',
    async (action) => {
      await after(action, ADA);

      const asked = backend.requests.find(({ url }) => url === '/v1/auth/me');
      expect(asked?.headers.authorization).toBe(`Bearer ${TOKEN}`);
    },
  );

  // A new session manager over the same secure store is a restart of the app.
  it.each(ACTIONS)(
    'should_keep_the_session_when_the_app_restarts_after_a_sign_in_or_a_sign_up',
    async (action) => {
      const { secrets } = await after(action, ADA);

      await expect(new SessionManager(secrets).read()).resolves.toEqual(
        new Session(TOKEN, USER, ADA.username),
      );
    },
  );

  describe('a password that the backend refuses', () => {
    const WRONG: Credentials = { username: 'ada', password: 'wrong horse battery' };

    it('should_give_wrong_credentials_when_the_backend_refuses_the_password', async () => {
      const { result } = await after('Login', WRONG);

      expect(errorOf(result).code).toBe(FailureCode.wrongCredentials);
    });

    it('should_keep_no_session_when_the_backend_refuses_the_password', async () => {
      const { secrets } = await after('Login', WRONG);

      await expect(new SessionManager(secrets).read()).resolves.toBeUndefined();
    });

    it('should_ask_for_no_account_when_the_backend_refuses_the_password', async () => {
      await after('Login', WRONG);

      expect(calls()).toEqual(['POST /v1/auth/login']);
    });
  });
});
