/** @jest-environment node */
import type { AccountApi } from '../../src/adapters/api/account-api';
import type { LeaderboardApi } from '../../src/adapters/api/leaderboard-api';
import type { LevelsApi } from '../../src/adapters/api/levels-api';
import type { ProgressApi } from '../../src/adapters/api/progress-api';
import { LocalProgressRepository } from '../../src/adapters/local-progress-repository';
import { SessionManager } from '../../src/adapters/session-manager';
import { Session } from '../../src/application/ports/session';
import { CompositionRoot } from '../../src/infrastructure/composition-root';
import { saveIn } from '../support/adapters/saved-progress';
import { InMemorySecretStore } from '../support/adapters/in-memory-secret-store';
import { RecordingLogger } from '../support/application/recording-logger';
import { KeyValueStoreDouble } from '../support/doubles/key-value-store-double';
import { ManualClock } from '../support/engine/manual-clock';
import { ProgressMother } from '../support/mothers/progress-mother';

// Issue #565: the root builds `AnonymousAdoption` and gives its app start operation to the provider
// through `adoptAnonymousProgress()`, inside `LoggingAspect` as every use case of the root.

const ADA = '0b6f6a4e-1c2d-4e5f-8a9b-0c1d2e3f4a5b';
const ANONYMOUS_KEY = 'progress:hexa-lines';
const ACCOUNT_KEY = `progress:${ADA}:hexa-lines`;

// A device with the score 40 saved with no account and Ada as the signed-in player.
async function deviceOfAda() {
  const store = new KeyValueStoreDouble();
  const secrets = new InMemorySecretStore();
  await new SessionManager(secrets).write(new Session('token-of-ada', ADA));
  await saveIn(new LocalProgressRepository(store), ProgressMother.scored(40));
  const logger = new RecordingLogger();
  const root = new CompositionRoot({ clock: new ManualClock(), logger, store, secrets });
  return { store, logger, root };
}

// A backend that signs Ada in and holds no progress.
const BACKEND: AccountApi & ProgressApi & LeaderboardApi & LevelsApi = {
  getLevels: () => Promise.resolve({ levels: [] }),
  signUp: () => Promise.resolve(),
  signIn: () => Promise.resolve({ accessToken: 'token-of-ada' }),
  currentUser: () => Promise.resolve({ userId: ADA }),
  syncProgress: (_token, body) =>
    Promise.resolve({ gameId: body.gameId, highScore: null, updatedAt: '', results: [] }),
  globalLeaderboard: (_token, gameId) => Promise.resolve({ gameId, highScores: [], standings: [] }),
  levelLeaderboard: (_token, gameId, levelId) => Promise.resolve({ gameId, levelId, entries: [] }),
};

describe('CompositionRoot adoption', () => {
  // Issue #467 (ACH-11): the root gives `AnonymousAdoption` the counter repository, so a sign-in
  // moves the counters of the achievements saved with no account to the account.
  it('should_move_the_anonymous_counters_to_the_account_when_the_player_signs_in', async () => {
    const store = new KeyValueStoreDouble();
    await store.set('achievement-counters:hexa-sort', '{"version":1,"best":0,"total":4}');
    const root = new CompositionRoot({
      clock: new ManualClock(),
      logger: new RecordingLogger(),
      store,
      api: BACKEND,
      secrets: new InMemorySecretStore(),
    });

    await root.accountPresenter().onLogin({ username: 'ada', password: 'correct horse battery' });

    expect(store.saved(`achievement-counters:${ADA}:hexa-sort`)).toBe(
      '{"version":1,"best":0,"total":4}',
    );
    expect(store.saved('achievement-counters:hexa-sort')).toBeUndefined();
  });

  it('should_adopt_the_anonymous_progress_and_log_one_entry_when_the_app_starts_with_a_signed_in_player', async () => {
    const { store, logger, root } = await deviceOfAda();

    await root.adoptAnonymousProgress();

    expect(store.saved(ACCOUNT_KEY)).toBeDefined();
    expect(store.saved(ANONYMOUS_KEY)).toBeUndefined();
    expect(logger.entries.map(({ useCase, outcome }) => `${useCase} ${outcome}`)).toEqual([
      'AnonymousAdoption success',
    ]);
  });

  it('should_log_the_failure_keep_the_anonymous_progress_and_not_reject_when_the_store_refuses_the_adoption', async () => {
    const { store, logger, root } = await deviceOfAda();
    store.failWrites();

    await expect(root.adoptAnonymousProgress()).resolves.toBeUndefined();

    expect(store.saved(ANONYMOUS_KEY)).toBeDefined();
    expect(
      logger.entries.map(({ useCase, outcome, error }) => `${useCase} ${outcome} ${error?.code}`),
    ).toEqual(['AnonymousAdoption failure save-failed']);
  });

  it('should_adopt_nothing_and_log_nothing_when_the_root_has_no_local_store', async () => {
    const logger = new RecordingLogger();
    const root = new CompositionRoot({ clock: new ManualClock(), logger });

    await expect(root.adoptAnonymousProgress()).resolves.toBeUndefined();

    expect(logger.entries).toEqual([]);
  });
});
