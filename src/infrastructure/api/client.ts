import createClient from 'openapi-fetch';

import type { AccountApi } from '../../adapters/api/account-api';
import { ApiFailure } from '../../adapters/api/api-failure';
import type { HealthApi } from '../../adapters/api/health-api';
import type { LeaderboardApi } from '../../adapters/api/leaderboard-api';
import type { LevelsApi } from '../../adapters/api/levels-api';
import type { ProgressApi } from '../../adapters/api/progress-api';
import type { paths } from './schema';

// The driver of the transport interfaces of layer 3 (classes.md decision 22, option A3).
// Each interface of `src/adapters/api/` covers one resource of hexablock-api.
export type ApiClient = HealthApi & AccountApi & ProgressApi & LeaderboardApi & LevelsApi;

// The longest wait for the whole answer of a request, in milliseconds (#465).
// `fetch` of React Native can wait with no end, so the client stops the request after it.
// The free web service of Render sleeps after 15 idle minutes and takes about one minute to start,
// so a shorter limit fails the first request after that. The number is chosen, not measured:
// #550 records the real time of the first request.
const ANSWER_TIMEOUT_MS = 90_000;

// The shorter limit of `GET /v1/levels`, in milliseconds (#48).
// No screen waits for this request: `ApiLevelRepository` answers from its last good answer.
export const LEVELS_TIMEOUT_MS = 5000;

// HTTP client for hexablock-api. The types come from the backend OpenAPI document.
// A call that the backend does not answer with success rejects with an `ApiFailure` with the status
// of the answer (#45, #46, #47, #48, #465). A call that gets no whole answer in its limit, or a
// success body of JSON that the connection cut (#659), rejects with an `ApiFailure` with no status. The message of a failure names the call, never a body or a
// token.
export function createApiClient(baseUrl: string): ApiClient {
  // Every request goes through `answerOrFail`, so no call can wait with no end (#465).
  const client = createClient<paths>({ baseUrl, fetch: answerOrFail(ANSWER_TIMEOUT_MS) });

  return {
    async getHealth() {
      const { data, response } = await client.GET('/v1/health');
      if (!response.ok || data === undefined) throw failureOf(response, 'GET /v1/health');
      return data;
    },

    // The backend answers 201 with no body, so the client reads the body as text.
    async signUp(body) {
      const { response } = await client.POST('/v1/auth/register', { body, parseAs: 'text' });
      if (!response.ok) throw failureOf(response, 'POST /v1/auth/register');
    },

    async signIn(body) {
      const { data, response } = await client.POST('/v1/auth/login', { body });
      if (!response.ok || data === undefined) throw failureOf(response, 'POST /v1/auth/login');
      return data;
    },

    // The bearer token goes in the Authorization header, as the token guard of the backend reads it.
    async currentUser(token) {
      const { data, response } = await client.GET('/v1/auth/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok || data === undefined) throw failureOf(response, 'GET /v1/auth/me');
      return data;
    },

    // The sync sends the bearer token of the session, as the token guard of the backend reads it.
    async syncProgress(token, body) {
      const { data, response } = await client.POST('/v1/progress', {
        body,
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok || data === undefined) throw failureOf(response, 'POST /v1/progress');
      return data;
    },

    // Both boards send the bearer token of the session, as the token guard of the backend reads it
    // (#47). The message of a failure names the path with no id and no token.
    async globalLeaderboard(token, gameId) {
      const { data, response } = await client.GET('/v1/leaderboard/{gameId}', {
        params: { path: { gameId } },
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok || data === undefined) {
        throw failureOf(response, 'GET /v1/leaderboard/{gameId}');
      }
      return data;
    },

    async levelLeaderboard(token, gameId, levelId) {
      const { data, response } = await client.GET('/v1/leaderboard/{gameId}/levels/{levelId}', {
        params: { path: { gameId, levelId } },
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok || data === undefined) {
        throw failureOf(response, 'GET /v1/leaderboard/{gameId}/levels/{levelId}');
      }
      return data;
    },

    // The stored levels (#48, #307). The route has no guard, so the request sends no token.
    // This request has the shorter limit `LEVELS_TIMEOUT_MS`.
    async getLevels() {
      const { data, response } = await client.GET('/v1/levels', {
        fetch: answerOrFail(LEVELS_TIMEOUT_MS),
      });
      if (!response.ok || data === undefined) throw failureOf(response, 'GET /v1/levels');
      return data;
    },
  };
}

// Gives the `fetch` of one limit. It sends one request and reads its whole answer in `limitMs`.
// After that time it stops the request. A request that gets no whole answer rejects with an
// `ApiFailure` with no status. The message names the method and the path of the request, never its
// body or its headers.
function answerOrFail(limitMs: number): (request: Request) => Promise<Response> {
  return async (request) => {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), limitMs);
    try {
      const response = await fetch(request, { signal: abort.signal });
      // The server can send the headers and then stop, so the limit also covers the body.
      const body = await response.text();
      // On Android, the `fetch` of Expo can end the read of a stopped request with a part of the body.
      if (abort.signal.aborted) throw new Error('The limit of the request passed.');
      // On Android, the same `fetch` also ends the read of a body that the connection cut with the
      // part that arrived (#659). A success body that says it is JSON and does not parse is such a
      // part. It is no answer, so it must not reach the parser of `openapi-fetch`.
      if (isCutJson(response, body)) throw new Error('The body of the answer is cut.');
      // A status such as 204 refuses an empty text as a body, so an empty body becomes `null`.
      return new Response(body === '' ? null : body, {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
      });
    } catch {
      throw new ApiFailure(
        undefined,
        `${request.method} ${new URL(request.url).pathname} got no answer.`,
      );
    } finally {
      clearTimeout(timer);
    }
  };
}

// True when the answer succeeded, says that its body is JSON and the body does not parse.
// A refusal keeps its status, so a refusal with any body is never cut. An empty body is no body.
function isCutJson(response: Response, body: string): boolean {
  if (!response.ok || body === '') return false;
  if (!(response.headers.get('content-type') ?? '').toLowerCase().includes('json')) return false;
  try {
    JSON.parse(body);
    return false;
  } catch {
    return true;
  }
}

// The failure of the call `call` with the status of its answer.
function failureOf(response: Response, call: string): ApiFailure {
  return new ApiFailure(response.status, `${call} answered ${response.status}.`);
}
