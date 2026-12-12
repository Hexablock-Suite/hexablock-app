/** @jest-environment node */
import type {
  GlobalLeaderboardDto,
  LevelLeaderboardDto,
} from '../../src/adapters/api/leaderboard-api';
import type { FailureCode } from '../../src/application/result';
import { GameIdMother } from '../support/mothers/game-id-mother';
import { ProgressMother } from '../support/mothers/progress-mother';
import { SessionMother } from '../support/mothers/session-mother';
import {
  AccountBackendTestingApi,
  type AccountCall,
} from '../support/testing-api/account/account-backend-testing-api';
import { LeaderboardBackendTestingApi } from '../support/testing-api/leaderboard/leaderboard-backend-testing-api';
import type { Board } from '../support/testing-api/leaderboard/leaderboard-testing-api';
import { SyncProgressBackendTestingApi } from '../support/testing-api/progress/sync-progress-backend-testing-api';

// Issue #581: the use cases of the backend run the real gateways of layer 3 and the real
// `ApiDtoMapper` over a transport double, as R10 of #579 does. The session and the progress live
// in the real `SessionManager` and `LocalProgressRepository` on stores in memory. The cases check
// how a gateway turns an answer or a failure of HTTP into the answer of the use case.

const LINES = GameIdMother.lines();
const FIT = GameIdMother.fit();
const ADA = SessionMother.ada();

// A Fit progress with the won level `fit-01`.
const wonFit = () => ProgressMother.fit(ProgressMother.fitLevel('fit-01', 3, 4, 9000));
const KEPT_FIT = { highScore: undefined, levels: [['fit-01', 3]] as const };
const signedIn = () => new SyncProgressBackendTestingApi().givenASignedInDevice(ADA);

// A device with a score of Lines and a won level of Fit. The backend keeps the best of each device
// (DS-12): a higher score of Lines and a Fit level that another device won.
const device = () =>
  signedIn()
    .givenTheProgressOfTheAccount(ProgressMother.scored(36))
    .givenTheProgressOfTheAccount(wonFit())
    .givenTheBackendKeeps({
      gameId: 'hexa-lines',
      highScore: 50,
      updatedAt: '2026-12-03T10:00:00.000Z',
      results: [],
    })
    .givenTheBackendKeeps({
      gameId: 'hexa-fit',
      highScore: null,
      updatedAt: '2026-12-03T10:00:00.000Z',
      results: [{ levelId: 'fit-02', stars: 2, moves: 6, elapsedMs: 12000 }],
    });

// Each kept text that the session manager cannot read, with its cause.
const UNREADABLE_SESSIONS: [string, string][] = [
  ['a text that is not JSON', 'eyJSECRETtoken'],
  ['another version', JSON.stringify({ version: 4, userId: 'ada', token: 'SECRETtoken' })],
  ['no user id', JSON.stringify({ version: 2, token: 'SECRETtoken' })],
  ['a blank user id', JSON.stringify({ version: 2, userId: ' ', token: 'SECRETtoken' })],
  ['version 1 with no token', JSON.stringify({ version: 1, userId: 'ada' })],
  ['a list', JSON.stringify([{ version: 2, userId: 'ada', token: 'SECRETtoken' }])],
];

describe('SyncProgress over ApiProgressGateway', () => {
  it('should_send_the_token_and_the_high_score_when_a_game_with_no_levels_syncs', async () => {
    const api = await device().whenTheProgressSyncs(LINES);

    api.thenEverySyncSucceeds().thenTheBackendCallsAre({
      token: 'token-of-ada',
      body: { gameId: 'hexa-lines', score: 36 },
    });
  });

  it('should_send_the_token_and_the_level_results_when_a_game_with_levels_syncs', async () => {
    const api = await device().whenTheProgressSyncs(FIT);

    api.thenEverySyncSucceeds().thenTheBackendCallsAre({
      token: 'token-of-ada',
      body: {
        gameId: 'hexa-fit',
        results: [{ levelId: 'fit-01', stars: 3, moves: 4, elapsedMs: 9000 }],
      },
    });
  });

  it('should_keep_the_higher_score_when_the_backend_answers_one_of_another_device', async () => {
    const api = await device().whenTheProgressSyncs(LINES);

    api.thenTheDeviceKeeps(LINES, { highScore: 50, levels: [] });
  });

  it('should_keep_the_levels_of_both_when_the_backend_answers_a_level_of_another_device', async () => {
    const api = await device().whenTheProgressSyncs(FIT);

    api.thenTheDeviceKeeps(FIT, {
      highScore: undefined,
      levels: [
        ['fit-01', 3],
        ['fit-02', 2],
      ],
    });
  });

  it('should_keep_the_synced_progress_of_a_game_when_another_game_syncs', async () => {
    const api = await device().givenTheProgressSynced(LINES).whenTheProgressSyncs(FIT);

    api.thenTheDeviceKeeps(LINES, { highScore: 50, levels: [] });
  });

  // A device that signed in under #45 kept a session of version 1. Its token still signs the sync.
  it('should_send_the_token_when_the_device_kept_a_session_of_version_1', async () => {
    const api = await signedIn()
      .givenTheKeptSessionText(
        JSON.stringify({ version: 1, token: 'token-of-v1', userId: SessionMother.adaId() }),
      )
      .givenTheProgressOfTheAccount(wonFit())
      .whenTheProgressSyncs(FIT);

    api.thenEverySyncSucceeds().thenTheSentTokensAre('token-of-v1');
  });

  // A refused token, a call with no answer and any other status lose no local progress (SYN-06).
  it.each<[number | undefined, FailureCode]>([
    [401, 'session-expired'],
    [undefined, 'backend-unreachable'],
    [400, 'sync-failed'],
  ])(
    'should_answer_the_code_of_the_failure_and_keep_the_local_progress_when_the_sync_transport_fails',
    async (status, code) => {
      const api = await signedIn()
        .givenTheProgressOfTheAccount(wonFit())
        .givenTheSyncCallFails(status)
        .whenTheProgressSyncs(FIT);

      api.thenItFailsWith(code).thenTheDeviceKeeps(FIT, KEPT_FIT);
    },
  );

  // A kept session that the manager cannot read gives no session, so the sync sends nothing.
  // The device holds anonymous progress, so a sync that reads any session has progress to send.
  it.each(UNREADABLE_SESSIONS)(
    'should_answer_sync_failed_and_send_nothing_when_the_kept_session_cannot_be_read',
    async (_case, kept) => {
      const api = await signedIn()
        .givenAProgressPlayedWithNoAccount(wonFit())
        .givenTheKeptSessionText(kept)
        .whenTheProgressSyncs(FIT);

      api.thenNothingIsSent().thenItFailsWith('sync-failed');
    },
  );

  // V8 quotes the start of a text that is not JSON in the message of its error, and so the token.
  // The answer and its cause hold no part of the kept text, so the log of the use case never shows it.
  it.each(UNREADABLE_SESSIONS)(
    'should_show_no_part_of_the_token_when_the_kept_session_cannot_be_read',
    async (_case, kept) => {
      const api = await signedIn()
        .givenAProgressPlayedWithNoAccount(wonFit())
        .givenTheKeptSessionText(kept)
        .whenTheProgressSyncs(FIT);

      api.thenTheFailureShowsNoPartOf('SECRET');
    },
  );
});

describe('Register and Login over ApiAccountGateway', () => {
  // Issue #521: both routes of the account are throttled. A 429 says that a later try can work.
  it('should_answer_too_many_attempts_and_store_no_session_when_the_sign_in_gets_429', async () => {
    const api = await new AccountBackendTestingApi()
      .givenTheCallFails('sign-in', 429)
      .whenThePlayerLogsIn();

    api.thenItFailsWith('too-many-attempts').thenTheCallsAre('sign-in').thenNoSessionIsKept();
  });

  it('should_answer_too_many_attempts_and_store_no_session_when_the_sign_up_gets_429', async () => {
    const api = await new AccountBackendTestingApi()
      .givenTheCallFails('sign-up', 429)
      .whenThePlayerSignsUp();

    api.thenItFailsWith('too-many-attempts').thenTheCallsAre('sign-up').thenNoSessionIsKept();
  });

  // A refused sign-up signs no one in. The use case keeps no session. The sign-in asks for the
  // account of the token: a 401 there says nothing of the credentials, so it is no wrong password.
  it.each<[AccountCall, number | undefined, FailureCode, AccountCall[]]>([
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
      const api = await new AccountBackendTestingApi()
        .givenTheCallFails(call, status)
        .whenThePlayerReachesTheCall(call);

      api
        .thenItFailsWith(code)
        .thenTheCallsAre(...calls)
        .thenNoSessionIsKept();
    },
  );
});

const NO_GLOBAL: GlobalLeaderboardDto = { gameId: 'hexa-fit', highScores: [], standings: [] };
const NO_LEVEL: LevelLeaderboardDto = { gameId: 'hexa-fit', levelId: 'fit-01', entries: [] };
const boards = () => new LeaderboardBackendTestingApi().givenASignedInDevice(ADA);

describe('GetGlobalLeaderboard and GetLevelLeaderboard over ApiLeaderboardGateway', () => {
  // A shared rank stays shared (1, 1, 3), and the rows keep the order of the backend (DS-4).
  it('should_give_the_rows_with_the_ranks_and_the_order_of_the_backend_when_the_global_board_is_read', async () => {
    const global: GlobalLeaderboardDto = {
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
    };

    const api = await boards().givenTheBackendBoards(global, NO_LEVEL).whenTheGlobalBoardIsRead();

    api.thenTheRowsAre(
      [1, 'ada', 'score', 900],
      [1, 'grace', 'score', 900],
      [3, 'alan', 'score', 400],
      [1, 'grace', 'standing', 9, 3, 20, 61000],
    );
  });

  it('should_give_the_rows_with_the_ranks_and_the_order_of_the_backend_when_the_level_board_is_read', async () => {
    const level: LevelLeaderboardDto = {
      gameId: 'hexa-fit',
      levelId: 'fit-01',
      entries: [
        { rank: 1, userId: 'u3', username: 'alan', stars: 3, moves: 3, elapsedMs: 5000 },
        { rank: 2, userId: 'u1', username: 'ada', stars: 2, moves: 4, elapsedMs: 7000 },
      ],
    };

    const api = await boards().givenTheBackendBoards(NO_GLOBAL, level).whenTheLevelBoardIsRead();

    api.thenTheRowsAre([1, 'alan', 'level', 3, 3, 5000], [2, 'ada', 'level', 2, 4, 7000]);
  });

  it.each<Board>(['global', 'level'])(
    'should_send_the_token_of_the_player_when_a_board_is_read',
    async (board) => {
      const api = await boards()
        .givenTheBackendBoards(NO_GLOBAL, NO_LEVEL)
        .whenTheBoardIsRead(board);

      api.thenItSucceeds().thenTheSentTokensAre('token-of-ada');
    },
  );

  it.each<[Board, number | undefined, FailureCode]>([
    ['global', 401, 'session-expired'],
    ['global', undefined, 'backend-unreachable'],
    ['global', 404, 'leaderboard-failed'],
    ['level', 401, 'session-expired'],
    ['level', undefined, 'backend-unreachable'],
    ['level', 404, 'level-has-no-board'],
  ])(
    'should_answer_the_code_of_the_failure_when_the_board_transport_fails',
    async (board, status, code) => {
      const api = await boards()
        .givenTheBackendBoards(NO_GLOBAL, NO_LEVEL)
        .givenTheBoardCallFails(status)
        .whenTheBoardIsRead(board);

      api.thenItFailsWith(code);
    },
  );
});
