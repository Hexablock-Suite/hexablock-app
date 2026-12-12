/** @jest-environment node */
import { FailureCode } from '../../src/application/result';
import { GameIdMother } from '../support/mothers/game-id-mother';
import { SessionMother } from '../support/mothers/session-mother';
import { SignInSyncTestingApi } from '../support/testing-api/account/sign-in-sync-testing-api';

// Issue #518 (SYN-08, APP-FR-13): `Login` and `Register` own the sync after a sign-in. Each one
// answers the session and the pending sync of every game. The sync stops at a refused token, and
// any other failed sync keeps the player signed in. The tests run the real use cases, the real
// local repository on a store in memory and the real session manager on a secure store in memory,
// as the composition root builds them. Only the stores and the two gateways of the backend are
// doubles.

const LINES = GameIdMother.lines();
const MERGE = GameIdMother.merge();
const SESSION = SessionMother.ada();

// A device with a score of Lines and of Merge played with no account.
const device = () => new SignInSyncTestingApi().givenAScoreOfEachGamePlayedWithNoAccount(50);

describe('Login and Register and the sync after a sign-in (SYN-08)', () => {
  // The answer comes before the sync, so the screen shows the signed-in player first (#46).
  it('should_give_the_session_and_send_nothing_when_the_player_signs_in', async () => {
    const api = await device().whenThePlayerLogsIn();

    api.thenItGivesTheSession(SESSION).thenNothingIsSent();
  });

  it('should_give_the_session_and_send_nothing_when_the_player_signs_up', async () => {
    const api = await device().whenThePlayerSignsUp();

    api.thenItGivesTheSession(SESSION).thenNothingIsSent();
  });

  it('should_sync_each_game_when_the_pending_sync_of_a_sign_in_runs', async () => {
    const api = await device().givenThePlayerLoggedIn().whenThePendingSyncRuns();

    api.thenItSucceeds().thenTheSentGamesAre(LINES, MERGE);
  });

  it('should_sync_each_game_when_the_pending_sync_of_a_sign_up_runs', async () => {
    const api = await device().givenThePlayerSignedUp().whenThePendingSyncRuns();

    api.thenItSucceeds().thenTheSentGamesAre(LINES, MERGE);
  });

  // The next request sends the same refused token, so the round stops at the first game.
  // The secure store cannot clear the token here, so only the stop keeps the token from going out.
  it('should_stop_the_round_when_one_sync_gets_session_expired', async () => {
    const api = await device()
      .givenTheSyncBackendFails(FailureCode.sessionExpired)
      .givenThePlayerLoggedIn()
      .givenASecureStorageThatRefusesWrites()
      .whenThePendingSyncRuns();

    api.thenItFailsWith(FailureCode.sessionExpired).thenTheSentGamesAre(LINES);
  });

  // A player with no network keeps the session. The local progress keeps every result.
  it('should_keep_the_player_signed_in_when_a_sync_fails_another_way', async () => {
    const api = await device()
      .givenTheSyncBackendFails(FailureCode.backendUnreachable)
      .givenThePlayerLoggedIn()
      .whenThePendingSyncRuns();

    api.thenItSucceeds().thenTheSentGamesAre(LINES, MERGE).thenTheKeptSessionIs(SESSION);
  });

  // A refused sign-in keeps the session that the store held, so a sync could still send.
  it('should_sync_nothing_when_the_sign_in_fails', async () => {
    const api = await device()
      .givenAKeptSession(SESSION)
      .givenTheAccountBackendRefuses(FailureCode.wrongCredentials)
      .whenThePlayerLogsIn();

    api.thenItFailsWith(FailureCode.wrongCredentials).thenNothingIsSent();
  });
});
