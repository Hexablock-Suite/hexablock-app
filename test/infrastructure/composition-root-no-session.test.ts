/** @jest-environment node */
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
const NOTICE =
  'La versión web no tiene cuentas, porque el navegador no tiene almacenamiento seguro para la sesión.';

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

describe('CompositionRoot with no secure store', () => {
  it('should_give_the_notice_and_no_form_when_the_root_has_no_secure_store', () => {
    const root = new CompositionRoot({
      clock: new ManualClock(),
      logger: new RecordingLogger(),
      api: backendOf([]),
    });

    const model = root.accountPresenter().viewModel();

    expect(model.notice).toBe(NOTICE);
    expect(Object.keys(model).sort()).toEqual(['back', 'notice', 'title']);
    expect(model.signedIn).toBeUndefined();
    expect(model.busy).toBeUndefined();
    expect(model.error).toBeUndefined();
  });

  it('should_call_no_backend_and_keep_the_notice_when_the_player_acts_on_the_account_screen_with_no_secure_store', async () => {
    const calls: string[] = [];
    const root = new CompositionRoot({
      clock: new ManualClock(),
      logger: new RecordingLogger(),
      api: backendOf(calls),
    });
    const presenter = root.accountPresenter();

    await presenter.onOpen();
    await presenter.onRegister(ADA);
    await presenter.onLogin(ADA);
    await presenter.onSignOut();

    expect(calls).toEqual([]);
    expect(presenter.viewModel().notice).toBe(NOTICE);
    expect(presenter.viewModel().signedIn).toBeUndefined();
    expect(presenter.viewModel().error).toBeUndefined();
  });

  // The global board of Lines and the board of the first Fit level.
  it.each([
    (root: CompositionRoot) => root.leaderboardPresenter(LINES),
    (root: CompositionRoot) => root.leaderboardPresenter(FIT, FIT_01),
  ])(
    'should_give_the_notice_and_no_sign_in_button_and_call_no_backend_when_a_board_opens_with_no_secure_store',
    async (board) => {
      const calls: string[] = [];
      const root = new CompositionRoot({
        clock: new ManualClock(),
        logger: new RecordingLogger(),
        api: backendOf(calls),
      });
      const presenter = board(root);

      await presenter.onOpen();

      const model = presenter.viewModel();
      expect(model.notice).toBe(NOTICE);
      expect(model.signIn).toBeUndefined();
      expect(model.error).toBeUndefined();
      expect(model.loading).toBeUndefined();
      expect(model.rows).toEqual([]);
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
