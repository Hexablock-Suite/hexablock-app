import { ApiAccountGateway } from '../../src/adapters/api/api-account-gateway';
import { ApiDtoMapper } from '../../src/adapters/api/api-dto-mapper';
import { SessionManager } from '../../src/adapters/session-manager';
import type { Credentials } from '../../src/application/ports/credentials';
import { FailureCode } from '../../src/application/result';
import { createApiClient } from '../../src/infrastructure/api/client';
import { InMemorySecretStore } from '../support/adapters/in-memory-secret-store';
import { accountUseCasesOver } from '../support/testing-api/wiring/account-wiring';

// Issue #659: on Android, the `fetch` of Expo ends the read of a body that the connection cut
// with the part of the body that arrived. The tests run the public use cases over the real gateway
// and the real HTTP client. A fetch double answers with the cut body, as the phone gives it.

const ADA: Credentials = { username: 'ada', password: 'correct horse battery' };
const JSON_HEADERS = { 'Content-Type': 'application/json' };

describe('an answer that the connection cut', () => {
  let spy: jest.SpyInstance;

  afterEach(() => {
    spy.mockRestore();
  });

  const answering = (body: string, status: number, headers: Record<string, string>) => {
    spy = jest
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () => new Response(body, { status, headers }));
  };

  const login = async () => {
    const secrets = new InMemorySecretStore();
    const accounts = new ApiAccountGateway(
      createApiClient('http://backend.test'),
      new ApiDtoMapper(),
    );
    const { Login } = accountUseCasesOver(accounts, new SessionManager(secrets));
    return { result: await Login.execute(ADA), secrets };
  };

  it.each(['{"accessToken":"token-of-the-sig', '{"accessToken":', '{'])(
    'should_answer_backend_unreachable_and_keep_no_session_when_the_sign_in_answer_is_cut',
    async (cut) => {
      answering(cut, 200, JSON_HEADERS);

      const { result, secrets } = await login();

      expect(result.ok ? undefined : result.error.code).toBe(FailureCode.backendUnreachable);
      await expect(new SessionManager(secrets).read()).resolves.toBeUndefined();
    },
  );

  // PRESERVE: a refusal keeps its status, whatever its body is.
  it('should_answer_wrong_credentials_when_the_refusal_has_a_body_that_is_not_json', async () => {
    answering('<html>Unauthorized</html>', 401, { 'Content-Type': 'text/html' });

    const { result } = await login();

    expect(result.ok ? undefined : result.error.code).toBe(FailureCode.wrongCredentials);
  });
});
