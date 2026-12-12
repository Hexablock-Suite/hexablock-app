/** @jest-environment node */
import type { AccountPresenter } from '../../src/adapters/account-presenter';
import type { AccountApi } from '../../src/adapters/api/account-api';
import type { LeaderboardApi } from '../../src/adapters/api/leaderboard-api';
import type { LevelsApi } from '../../src/adapters/api/levels-api';
import type { ProgressApi } from '../../src/adapters/api/progress-api';
import { LevelId } from '../../src/domain/progress/level-id';
import { GameId } from '../../src/domain/shared/game-id';
import { CompositionRoot } from '../../src/infrastructure/composition-root';
import { InMemoryKeyValueStore } from '../support/adapters/in-memory-key-value-store';
import { InMemorySecretStore } from '../support/adapters/in-memory-secret-store';
import { RecordingLogger } from '../support/application/recording-logger';
import { ManualClock } from '../support/engine/manual-clock';

// Issue #466: the web build has no secure storage, so its root has no `secrets` driver. A root
// with no secure store has no session: its account presenter and its leaderboard presenter show
// the notice that says why, with no form and no sign-in button, and they call no backend.

const LINES = GameId.of('hexa-lines');
const FIT = GameId.of('hexa-fit');
const FIT_01 = LevelId.of('fit-01');
const ADA = { username: 'ada', password: 'correct horse battery' };

// A backend that records each call of the account, the progress and the boards. The levels answer
// empty, as the root asks for them when it starts.
function backendOf(calls: string[]) {
  const api: AccountApi & ProgressApi & LeaderboardApi & LevelsApi = {
    getLevels: () => Promise.resolve({ levels: [] }),
    signUp: () => {
      calls.push('signUp');
      return Promise.resolve();
    },
    signIn: () => {
      calls.push('signIn');
      return Promise.resolve({ accessToken: 'token-of-ada' });
    },
    currentUser: () => {
      calls.push('currentUser');
      return Promise.resolve({ userId: '0b6f6a4e-1c2d-4e5f-8a9b-0c1d2e3f4a5b' });
    },
    syncProgress: (_token, body) => {
      calls.push('syncProgress');
      return Promise.resolve({ gameId: body.gameId, highScore: null, updatedAt: '', results: [] });
    },
    globalLeaderboard: (_token, gameId) => {
      calls.push('globalLeaderboard');
      return Promise.resolve({ gameId, highScores: [], standings: [] });
    },
    levelLeaderboard: (_token, gameId, levelId) => {
      calls.push('levelLeaderboard');
      return Promise.resolve({ gameId, levelId, entries: [] });
    },
  };
  return api;
}

// A root with a backend and no secure store, and the calls that the backend gets.
function rootWithNoSecureStore() {
  const calls: string[] = [];
  const root = new CompositionRoot({
    clock: new ManualClock(),
    logger: new RecordingLogger(),
    api: backendOf(calls),
  });
  return { root, calls };
}
describe('CompositionRoot with no secure store', () => {
  it('should_give_the_notice_and_no_form_when_the_root_has_no_secure_store', () => {
    const { root } = rootWithNoSecureStore();

    const model = root.accountPresenter().viewModel();

    expect(model.notice).toBeDefined();
    expect(model.form).toBeUndefined();
  });

  // Each action calls no backend, and the screen keeps the notice with no player, no error and no
  // busy text.
  it.each<(presenter: AccountPresenter) => Promise<void>>([
    (presenter) => presenter.onOpen(),
    (presenter) => presenter.onRegister(ADA),
    (presenter) => presenter.onLogin(ADA),
    (presenter) => presenter.onSignOut(),
  ])(
    'should_do_nothing_when_the_player_acts_on_the_account_screen_with_no_secure_store',
    async (act) => {
      const { root, calls } = rootWithNoSecureStore();
      const presenter = root.accountPresenter();
      const before = presenter.viewModel();

      await act(presenter);

      expect(calls).toEqual([]);
      expect(presenter.viewModel()).toEqual(before);
    },
  );

  // The global board of Lines and the board of the first Fit level.
  const BOARDS = [
    (root: CompositionRoot) => root.leaderboardPresenter(LINES),
    (root: CompositionRoot) => root.leaderboardPresenter(FIT, FIT_01),
  ];

  it.each(BOARDS)(
    'should_give_the_notice_in_place_of_the_board_when_a_board_opens_with_no_secure_store',
    async (board) => {
      const presenter = board(rootWithNoSecureStore().root);

      await presenter.onOpen();

      const { notice, signIn, error, loading, rows } = presenter.viewModel();
      expect(notice).toBeDefined();
      expect({ signIn, error, loading, rows }).toEqual({ rows: [] });
    },
  );

  it.each(BOARDS)(
    'should_call_no_backend_when_a_board_opens_with_no_secure_store',
    async (board) => {
      const { root, calls } = rootWithNoSecureStore();

      await board(root).onOpen();

      expect(calls).toEqual([]);
    },
  );

  it('should_write_no_log_entry_when_the_player_opens_the_account_and_a_board_with_no_secure_store', async () => {
    const logger = new RecordingLogger();
    const root = new CompositionRoot({ clock: new ManualClock(), logger, api: backendOf([]) });

    await root.accountPresenter().onOpen();
    await root.leaderboardPresenter(LINES).onOpen();

    expect(logger.entries).toEqual([]);
  });

  it('should_keep_the_anonymous_progress_where_it_is_when_the_app_starts_with_no_secure_store', async () => {
    const logger = new RecordingLogger();
    const store = new InMemoryKeyValueStore();
    const saved =
      '{"version":1,"levels":[{"score":0,"levelId":"fit-01","stars":3,"moves":3,"elapsedMs":9000}]}';
    await store.set('progress:hexa-fit', saved);
    const root = new CompositionRoot({
      clock: new ManualClock(),
      logger,
      store,
      api: backendOf([]),
    });

    await root.adoptAnonymousProgress();

    await expect(store.get('progress:hexa-fit')).resolves.toBe(saved);
    expect(logger.entries.map(({ useCase, outcome }) => `${useCase} ${outcome}`)).toEqual([
      'AnonymousAdoption success',
    ]);
  });

  it('should_keep_the_failure_of_a_missing_backend_when_the_root_has_a_secure_store_and_no_backend', () => {
    const root = new CompositionRoot({
      clock: new ManualClock(),
      logger: new RecordingLogger(),
      store: new InMemoryKeyValueStore(),
      secrets: new InMemorySecretStore(),
    });

    expect(() => root.accountPresenter()).toThrow(RangeError);
    expect(() => root.leaderboardPresenter(LINES)).toThrow(RangeError);
  });
});
