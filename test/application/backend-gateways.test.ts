/** @jest-environment node */
import type { AccountApi } from '../../src/adapters/api/account-api';
import { ApiAccountGateway } from '../../src/adapters/api/api-account-gateway';
import { ApiDtoMapper } from '../../src/adapters/api/api-dto-mapper';
import { ApiFailure } from '../../src/adapters/api/api-failure';
import { ApiLeaderboardGateway } from '../../src/adapters/api/api-leaderboard-gateway';
import { ApiProgressGateway } from '../../src/adapters/api/api-progress-gateway';
import type {
  GlobalLeaderboardDto,
  LeaderboardApi,
  LevelLeaderboardDto,
} from '../../src/adapters/api/leaderboard-api';
import type {
  ProgressApi,
  ProgressDto,
  SyncProgressDto,
} from '../../src/adapters/api/progress-api';
import { LocalProgressRepository } from '../../src/adapters/local-progress-repository';
import { SessionManager } from '../../src/adapters/session-manager';
import { Login } from '../../src/application/account/login';
import { Register } from '../../src/application/account/register';
import { GetGlobalLeaderboard } from '../../src/application/leaderboard/get-global-leaderboard';
import { GetLevelLeaderboard } from '../../src/application/leaderboard/get-level-leaderboard';
import type { LeaderboardRecord } from '../../src/application/ports/leaderboard';
import { ProgressOwner } from '../../src/application/ports/progress-owner';
import { Session } from '../../src/application/ports/session';
import { SyncProgress } from '../../src/application/progress/sync-progress';
import { GameProgress } from '../../src/domain/progress/game-progress';
import { LevelId } from '../../src/domain/progress/level-id';
import { ProgressRecord } from '../../src/domain/progress/progress-model';
import { Stars } from '../../src/domain/progress/stars';
import { ElapsedTime } from '../../src/domain/shared/elapsed-time';
import { GameId } from '../../src/domain/shared/game-id';
import { Moves } from '../../src/domain/shared/moves';
import { Score } from '../../src/domain/shared/score';
import { InMemoryKeyValueStore } from '../support/adapters/in-memory-key-value-store';
import { InMemorySecretStore } from '../support/adapters/in-memory-secret-store';
import { saveIn } from '../support/adapters/saved-progress';
import { errorOf, valueOf } from '../support/application/game-use-cases';
import { contentOf, recordContentOf } from '../support/engine/progress-content';
import { delivered } from '../support/engine/value-receiver';

// Issue #581: the use cases of the backend run the real gateways of layer 3 and the real
// `ApiDtoMapper` over a transport double, as R10 of #579 does. The session and the progress live
// in the real `SessionManager` and `LocalProgressRepository` on stores in memory. The cases check
// how a gateway turns an answer or a failure of HTTP into the answer of the use case.

const LINES = GameId.of('hexa-lines');
const FIT = GameId.of('hexa-fit');
const ADA_ID = '0b6f6a4e-1c2d-4e5f-8a9b-0c1d2e3f4a5b';
const ADA = new Session('token-of-ada', ADA_ID);
const CREDENTIALS = { username: 'ada', password: 'correct horse battery' };

// The `ApiFailure` of a call that got the status `status`, or no answer with no status.
function failure(status: number | undefined): ApiFailure {
  return new ApiFailure(
    status,
    status === undefined ? 'The call got no answer.' : `The call answered ${status}.`,
  );
}

// A signed-in device: the secure store, the session manager and the local progress.
async function signedIn() {
  const secrets = new InMemorySecretStore();
  const sessions = new SessionManager(secrets);
  await sessions.write(ADA);
  const progress = new LocalProgressRepository(new InMemoryKeyValueStore(), sessions);
  return { secrets, sessions, progress };
}

// A Fit level result with a time.
const fitLevel = (id: string, stars: number) =>
  ProgressRecord.of({
    gameId: FIT,
    score: Score.of(0),
    levelId: LevelId.of(id),
    stars: Stars.of(stars),
    moves: Moves.of(4),
    elapsedMs: ElapsedTime.ofMs(9000),
  });

// A progress transport that records each call and gives `answer` for each game, or rejects with `refusal`.
class ProgressTransport implements ProgressApi {
  readonly calls: { token: string; body: SyncProgressDto }[] = [];
  constructor(
    private readonly answers: Readonly<Record<string, ProgressDto>> = {},
    private readonly refusal?: ApiFailure,
  ) {}
  syncProgress(token: string, body: SyncProgressDto): Promise<ProgressDto> {
    this.calls.push({ token, body });
    if (this.refusal !== undefined) return Promise.reject(this.refusal);
    const answer = this.answers[body.gameId];
    return Promise.resolve(
      answer ?? {
        gameId: body.gameId,
        highScore: null,
        updatedAt: '2026-12-03T10:00:00.000Z',
        results: [],
      },
    );
  }
}

function syncOver(device: Awaited<ReturnType<typeof signedIn>>, api: ProgressApi): SyncProgress {
  return new SyncProgress(
    device.sessions,
    device.progress,
    device.progress,
    new ApiProgressGateway(api, new ApiDtoMapper()),
  );
}

// The high score and the stars of each level of the progress of `gameId` that the device keeps
// for the account. Since #519 `LoadProgress` answers the high score only, so the test reads the
// repository.
async function loaded(progress: LocalProgressRepository, gameId: GameId) {
  const read = await progress.load(ProgressOwner.of(ADA_ID), gameId);
  if (read === undefined) return undefined;
  const { highScore, levels } = contentOf(read);
  return {
    highScore: highScore === undefined ? undefined : delivered(recordContentOf(highScore).score),
    levels: levels.map((record) => {
      const { levelId, stars } = recordContentOf(record);
      return [levelId && delivered(levelId), stars && delivered(stars)];
    }),
  };
}

describe('SyncProgress over ApiProgressGateway', () => {
  // The backend keeps the best of each device (DS-12): its answer brings a higher score of Lines
  // and a Fit level that another device won, and the local progress keeps both.
  it('should_send_the_token_and_the_progress_and_keep_the_answer_when_the_backend_syncs', async () => {
    const device = await signedIn();
    const owner = ProgressOwner.of(ADA_ID);
    const lines = GameProgress.start(LINES);
    lines.recordScore(ProgressRecord.of({ gameId: LINES, score: Score.of(36) }));
    await saveIn(device.progress, lines, owner);
    const fit = GameProgress.start(FIT);
    fit.recordLevel(fitLevel('fit-01', 3));
    await saveIn(device.progress, fit, owner);
    const api = new ProgressTransport({
      'hexa-lines': {
        gameId: 'hexa-lines',
        highScore: 50,
        updatedAt: '2026-12-03T10:00:00.000Z',
        results: [],
      },
      'hexa-fit': {
        gameId: 'hexa-fit',
        highScore: null,
        updatedAt: '2026-12-03T10:00:00.000Z',
        results: [{ levelId: 'fit-02', stars: 2, moves: 6, elapsedMs: 12000 }],
      },
    });
    const sync = syncOver(device, api);

    valueOf(await sync.execute({ gameId: LINES }));
    valueOf(await sync.execute({ gameId: FIT }));

    expect(api.calls).toEqual([
      { token: 'token-of-ada', body: { gameId: 'hexa-lines', score: 36 } },
      {
        token: 'token-of-ada',
        body: {
          gameId: 'hexa-fit',
          results: [{ levelId: 'fit-01', stars: 3, moves: 4, elapsedMs: 9000 }],
        },
      },
    ]);
    expect(await loaded(device.progress, LINES)).toEqual({ highScore: 50, levels: [] });
    expect(await loaded(device.progress, FIT)).toEqual({
      highScore: undefined,
      levels: [
        ['fit-01', 3],
        ['fit-02', 2],
      ],
    });
  });

  // A device that signed in under #45 kept a session of version 1. Its token still signs the sync.
  it('should_send_the_token_when_the_device_kept_a_session_of_version_1', async () => {
    const device = await signedIn();
    await device.secrets.set(
      'session',
      JSON.stringify({ version: 1, token: 'token-of-v1', userId: ADA_ID }),
    );
    const fit = GameProgress.start(FIT);
    fit.recordLevel(fitLevel('fit-01', 3));
    await saveIn(device.progress, fit, ProgressOwner.of(ADA_ID));
    const api = new ProgressTransport();

    valueOf(await syncOver(device, api).execute({ gameId: FIT }));

    expect(api.calls.map(({ token }) => token)).toEqual(['token-of-v1']);
  });

  // A refused token, a call with no answer and any other status lose no local progress (SYN-06).
  it.each<[number | undefined, string]>([
    [401, 'session-expired'],
    [undefined, 'backend-unreachable'],
    [400, 'sync-failed'],
  ])(
    'should_answer_the_code_of_the_failure_and_keep_the_local_progress_when_the_sync_transport_fails',
    async (status, code) => {
      const device = await signedIn();
      const fit = GameProgress.start(FIT);
      fit.recordLevel(fitLevel('fit-01', 3));
      await saveIn(device.progress, fit, ProgressOwner.of(ADA_ID));

      const result = await syncOver(device, new ProgressTransport({}, failure(status))).execute({
        gameId: FIT,
      });

      expect(errorOf(result).code).toBe(code);
      expect(await loaded(device.progress, FIT)).toEqual({
        highScore: undefined,
        levels: [['fit-01', 3]],
      });
    },
  );

  // A kept session that the manager cannot read gives no session, so the sync sends nothing.
  // The device holds anonymous progress, so a sync that reads any session has progress to send.
  // V8 quotes the start of a text that is not JSON in the message of its error, and so the token.
  // The answer and its cause hold no part of the kept text, so the log of the use case never shows it.
  it.each<[string, string]>([
    ['a text that is not JSON', 'eyJSECRETtoken'],
    ['another version', JSON.stringify({ version: 3, userId: 'ada', token: 'SECRETtoken' })],
    ['no user id', JSON.stringify({ version: 2, token: 'SECRETtoken' })],
    ['a blank user id', JSON.stringify({ version: 2, userId: ' ', token: 'SECRETtoken' })],
    ['version 1 with no token', JSON.stringify({ version: 1, userId: 'ada' })],
    ['a list', JSON.stringify([{ version: 2, userId: 'ada', token: 'SECRETtoken' }])],
  ])(
    'should_answer_sync_failed_and_send_nothing_when_the_kept_session_cannot_be_read',
    async (_case, kept) => {
      const device = await signedIn();
      const fit = GameProgress.start(FIT);
      fit.recordLevel(fitLevel('fit-01', 3));
      await saveIn(device.progress, fit);
      await device.secrets.set('session', kept);
      const api = new ProgressTransport();

      const result = await syncOver(device, api).execute({ gameId: FIT });

      expect(api.calls).toEqual([]);
      const error = errorOf(result);
      expect(error.code).toBe('sync-failed');
      expect(`${error.message} ${String(error.cause)}`).not.toContain('SECRET');
    },
  );
});

// An account transport that records each call. `refuse` names the call that fails and how.
function accountTransport(refuse: {
  call: 'sign-up' | 'sign-in' | 'current-user';
  failure: ApiFailure;
}) {
  const calls: string[] = [];
  const api: AccountApi = {
    signUp: async () => {
      calls.push('sign-up');
      if (refuse.call === 'sign-up') throw refuse.failure;
    },
    signIn: async () => {
      calls.push('sign-in');
      if (refuse.call === 'sign-in') throw refuse.failure;
      return { accessToken: 'token-of-ada' };
    },
    currentUser: async () => {
      calls.push('current-user');
      if (refuse.call === 'current-user') throw refuse.failure;
      return { userId: ADA_ID, username: 'ada' } as never;
    },
  };
  return { api, calls };
}

describe('Register and Login over ApiAccountGateway', () => {
  // A refused sign-up signs no one in. The use case keeps no session. The sign-in asks for the
  // account of the token: a 401 there says nothing of the credentials, so it is no wrong password.
  it.each<['sign-up' | 'sign-in' | 'current-user', number | undefined, string, string[]]>([
    ['sign-up', 409, 'username-taken', ['sign-up']],
    ['sign-up', 400, 'invalid-credentials', ['sign-up']],
    ['sign-up', undefined, 'backend-unreachable', ['sign-up']],
    ['sign-in', 401, 'wrong-credentials', ['sign-in']],
    ['sign-in', undefined, 'backend-unreachable', ['sign-in']],
    ['current-user', 401, 'login-failed', ['sign-in', 'current-user']],
    ['current-user', undefined, 'backend-unreachable', ['sign-in', 'current-user']],
  ])(
    'should_answer_the_code_of_the_refusal_and_keep_no_session_when_the_account_transport_refuses',
    async (call, status, code, calls) => {
      const transport = accountTransport({ call, failure: failure(status) });
      const sessions = new SessionManager(new InMemorySecretStore());
      const gateway = new ApiAccountGateway(transport.api, new ApiDtoMapper());
      const useCase =
        call === 'sign-up' ? new Register(gateway, sessions) : new Login(gateway, sessions);

      const error = errorOf(await useCase.execute(CREDENTIALS));

      expect(error.code).toBe(code);
      expect(transport.calls).toEqual(calls);
      await expect(sessions.read()).resolves.toBeUndefined();
    },
  );
});

// A leaderboard transport that records each token and gives the boards of the test,
// or rejects with `refusal`.
class BoardTransport implements LeaderboardApi {
  readonly tokens: string[] = [];
  constructor(
    private readonly global: GlobalLeaderboardDto,
    private readonly level: LevelLeaderboardDto,
    private readonly refusal?: ApiFailure,
  ) {}
  globalLeaderboard(token: string): Promise<GlobalLeaderboardDto> {
    this.tokens.push(token);
    return this.refusal === undefined ? Promise.resolve(this.global) : Promise.reject(this.refusal);
  }
  levelLeaderboard(token: string): Promise<LevelLeaderboardDto> {
    this.tokens.push(token);
    return this.refusal === undefined ? Promise.resolve(this.level) : Promise.reject(this.refusal);
  }
}

const NO_GLOBAL: GlobalLeaderboardDto = { gameId: 'hexa-fit', highScores: [], standings: [] };
const NO_LEVEL: LevelLeaderboardDto = { gameId: 'hexa-fit', levelId: 'fit-01', entries: [] };

// The plain values of a record of a board.
function plain(record: LeaderboardRecord) {
  switch (record.kind) {
    case 'score':
      return [delivered(record.score)];
    case 'standing':
      return [
        delivered(record.stars),
        record.levelsCompleted,
        delivered(record.moves),
        delivered(record.elapsed),
      ];
    case 'level':
      return [delivered(record.stars), delivered(record.moves), delivered(record.elapsed)];
  }
}

async function boardsOver(api: LeaderboardApi) {
  const device = await signedIn();
  const gateway = new ApiLeaderboardGateway(api, new ApiDtoMapper());
  return {
    global: (gameId: GameId) =>
      new GetGlobalLeaderboard(device.sessions, gateway).execute({ gameId }),
    level: () =>
      new GetLevelLeaderboard(device.sessions, gateway).execute({
        gameId: FIT,
        levelId: LevelId.of('fit-01'),
      }),
  };
}

describe('GetGlobalLeaderboard and GetLevelLeaderboard over ApiLeaderboardGateway', () => {
  // A shared rank stays shared (1, 1, 3), and the rows keep the order of the backend (DS-4).
  it('should_give_the_rows_with_the_ranks_and_the_order_of_the_backend_when_the_boards_are_read', async () => {
    const api = new BoardTransport(
      {
        gameId: 'hexa-fit',
        highScores: [
          { rank: 1, userId: 'u1', username: 'ada', highScore: 900 },
          { rank: 1, userId: 'u2', username: 'grace', highScore: 900 },
          { rank: 3, userId: 'u3', username: 'alan', highScore: 400 },
        ],
        standings: [
          {
            rank: 1,
            userId: 'u2',
            username: 'grace',
            stars: 9,
            levelsCompleted: 3,
            moves: 20,
            elapsedMs: 61000,
          },
        ],
      },
      {
        gameId: 'hexa-fit',
        levelId: 'fit-01',
        entries: [
          { rank: 1, userId: 'u3', username: 'alan', stars: 3, moves: 3, elapsedMs: 5000 },
          { rank: 2, userId: 'u1', username: 'ada', stars: 2, moves: 4, elapsedMs: 7000 },
        ],
      },
    );
    const boards = await boardsOver(api);

    const global = valueOf(await boards.global(FIT));
    const level = valueOf(await boards.level());

    expect(
      global.rows.map(({ rank, username, record }) => [
        rank,
        username,
        record.kind,
        ...plain(record),
      ]),
    ).toEqual([
      [1, 'ada', 'score', 900],
      [1, 'grace', 'score', 900],
      [3, 'alan', 'score', 400],
      [1, 'grace', 'standing', 9, 3, 20, 61000],
    ]);
    expect(
      level.rows.map(({ rank, username, record }) => [
        rank,
        username,
        record.kind,
        ...plain(record),
      ]),
    ).toEqual([
      [1, 'alan', 'level', 3, 3, 5000],
      [2, 'ada', 'level', 2, 4, 7000],
    ]);
    expect(api.tokens).toEqual(['token-of-ada', 'token-of-ada']);
  });

  it.each<['global' | 'level', number | undefined, string]>([
    ['global', 401, 'session-expired'],
    ['global', undefined, 'backend-unreachable'],
    ['global', 404, 'leaderboard-failed'],
    ['level', 401, 'session-expired'],
    ['level', undefined, 'backend-unreachable'],
    ['level', 404, 'level-has-no-board'],
  ])(
    'should_answer_the_code_of_the_failure_when_the_board_transport_fails',
    async (board, status, code) => {
      const boards = await boardsOver(new BoardTransport(NO_GLOBAL, NO_LEVEL, failure(status)));

      const result = board === 'global' ? await boards.global(FIT) : await boards.level();

      expect(errorOf(result).code).toBe(code);
    },
  );
});
