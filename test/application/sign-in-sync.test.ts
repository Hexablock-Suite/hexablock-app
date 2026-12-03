/** @jest-environment node */
import { LocalProgressRepository } from '../../src/adapters/local-progress-repository';
import { SessionManager } from '../../src/adapters/session-manager';
import { Login } from '../../src/application/account/login';
import { Register } from '../../src/application/account/register';
import { SessionAspect } from '../../src/application/aspects/session-aspect';
import { AccountFailure, type AccountGateway } from '../../src/application/ports/account-gateway';
import type { Credentials } from '../../src/application/ports/credentials';
import { SyncFailure, type ProgressGateway } from '../../src/application/ports/progress-gateway';
import { Session } from '../../src/application/ports/session';
import { SaveProgress } from '../../src/application/progress/save-progress';
import { SyncProgress } from '../../src/application/progress/sync-progress';
import type { Result } from '../../src/application/result';
import type { GameProgress } from '../../src/domain/progress/game-progress';
import { HighScoreProgress } from '../../src/domain/progress/high-score-progress';
import { GameResult } from '../../src/domain/progress/progress-model';
import { GameId } from '../../src/domain/shared/game-id';
import { Score } from '../../src/domain/shared/score';
import { InMemoryKeyValueStore } from '../support/adapters/in-memory-key-value-store';
import { InMemorySecretStore } from '../support/adapters/in-memory-secret-store';
import { errorOf, valueOf } from '../support/application/game-use-cases';
import { contentOf } from '../support/engine/progress-content';

// Issue #518 (SYN-08, APP-FR-13): `Login` and `Register` own the sync after a sign-in. Each one
// answers the session and the pending sync of every game. The sync stops at a refused token, and
// any other failed sync keeps the player signed in. The tests run the real use cases, the real
// local repository on a store in memory and the real session manager on a secure store in memory,
// as the composition root builds them. Only the stores and the two gateways of the backend are
// doubles.

const LINES = GameId.of('hexa-lines');
const MERGE = GameId.of('hexa-merge');
const ADA: Credentials = { username: 'ada', password: 'correct horse battery' };
const SESSION = new Session('token-of-ada', '0b6f6a4e-1c2d-4e5f-8a9b-0c1d2e3f4a5b');

// An account gateway whose two operations give the session of Ada, or throw `failure`.
function accountsOf(failure?: AccountFailure): AccountGateway {
  const answer = () => (failure === undefined ? Promise.resolve(SESSION) : Promise.reject(failure));
  return { register: answer, login: answer };
}

// A secure store that refuses each write once `locked` is set, as a broken keychain does.
// Then `SessionAspect` cannot clear a refused token, and the token stays in the store.
class LockingSecretStore extends InMemorySecretStore {
  locked = false;
  override set(key: string, value: string): Promise<void> {
    if (this.locked) return Promise.reject(new Error('The keychain refuses the write.'));
    return super.set(key, value);
  }
}

// A progress gateway of the backend that records the game of each sync and gives back the sent
// progress, or throws `failure`.
class RecordingGateway implements ProgressGateway {
  readonly sent: GameId[] = [];
  constructor(private readonly failure?: SyncFailure) {}
  sync(_session: Session, progress: GameProgress): Promise<GameProgress> {
    this.sent.push(contentOf(progress).gameId);
    if (this.failure !== undefined) return Promise.reject(this.failure);
    return Promise.resolve(progress);
  }
}

// `Login` and `Register` of the games Lines and Merge, as the composition root builds them:
// `SyncProgress` has its `SessionAspect`, and each game has a score played with no account.
async function accountOf(
  options: {
    accounts?: AccountGateway;
    gateway?: RecordingGateway;
    secrets?: InMemorySecretStore;
  } = {},
) {
  const sessions = new SessionManager(options.secrets ?? new InMemorySecretStore());
  const progress = new LocalProgressRepository(new InMemoryKeyValueStore(), sessions);
  for (const gameId of [LINES, MERGE]) {
    const save = new SaveProgress(progress, new HighScoreProgress(), gameId);
    valueOf(await save.execute(GameResult.endless({ gameId, score: Score.of(50) })));
  }
  const gateway = options.gateway ?? new RecordingGateway();
  const syncProgress = new SessionAspect(
    new SyncProgress(sessions, progress, progress, gateway),
    sessions,
    'optional',
  );
  const accounts = options.accounts ?? accountsOf();
  const merge = { anonymous: progress, gameIds: [LINES, MERGE] };
  const sync = { syncProgress, gameIds: [LINES, MERGE] };
  return {
    login: new Login(accounts, sessions, merge, sync),
    register: new Register(accounts, sessions, merge, sync),
    sessions,
    gateway,
  };
}

const codeOf = (result: Result<unknown>) => (result.ok ? undefined : result.error.code);

describe('Login and Register and the sync after a sign-in (SYN-08)', () => {
  // The answer comes before the sync, so the screen shows the signed-in player first (#46).
  it('should_sync_each_game_when_the_sign_in_succeeds', async () => {
    const { login, gateway } = await accountOf();

    const signedIn = valueOf(await login.execute(ADA));
    const sentBefore = [...gateway.sent];
    const answer = await signedIn.sync();

    expect(signedIn.session).toBe(SESSION);
    expect(sentBefore).toEqual([]);
    expect(answer.ok).toBe(true);
    expect(gateway.sent).toEqual([LINES, MERGE]);
  });

  it('should_sync_each_game_when_the_sign_up_succeeds', async () => {
    const { register, gateway } = await accountOf();

    const signedIn = valueOf(await register.execute(ADA));
    const sentBefore = [...gateway.sent];
    const answer = await signedIn.sync();

    expect(signedIn.session).toBe(SESSION);
    expect(sentBefore).toEqual([]);
    expect(answer.ok).toBe(true);
    expect(gateway.sent).toEqual([LINES, MERGE]);
  });

  // The next request sends the same refused token, so the round stops at the first game.
  // The secure store cannot clear the token here, so only the stop keeps the token from going out.
  it('should_stop_the_round_when_one_sync_gets_session_expired', async () => {
    const gateway = new RecordingGateway(
      new SyncFailure('session-expired', 'POST /v1/progress answered 401.'),
    );
    const secrets = new LockingSecretStore();
    const { login } = await accountOf({ gateway, secrets });
    const signedIn = valueOf(await login.execute(ADA));
    secrets.locked = true;

    const answer = await signedIn.sync();

    expect(gateway.sent).toEqual([LINES]);
    expect(codeOf(answer)).toBe('session-expired');
  });

  // A player with no network keeps the session. The local progress keeps every result.
  it('should_keep_the_player_signed_in_when_a_sync_fails_another_way', async () => {
    const gateway = new RecordingGateway(new SyncFailure('backend-unreachable', 'No answer.'));
    const { login, sessions } = await accountOf({ gateway });

    const answer = await valueOf(await login.execute(ADA)).sync();

    expect(answer.ok).toBe(true);
    expect(gateway.sent).toEqual([LINES, MERGE]);
    await expect(sessions.read()).resolves.toEqual(SESSION);
  });

  // A refused sign-in keeps the session that the store held, so a sync could still send.
  it('should_sync_nothing_when_the_sign_in_fails', async () => {
    const accounts = accountsOf(
      new AccountFailure('wrong-credentials', 'POST /v1/auth/login answered 401.'),
    );
    const { login, gateway, sessions } = await accountOf({ accounts });
    await sessions.write(SESSION);

    const result = await login.execute(ADA);

    expect(errorOf(result).code).toBe('wrong-credentials');
    expect(gateway.sent).toEqual([]);
  });
});
