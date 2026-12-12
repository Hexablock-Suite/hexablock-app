/** @jest-environment node */
import fit01 from '../../src/adapters/levels/fit/fit-01.json';
import type { LevelSummary } from '../../src/application/levels/level-summary';
import type { MoveResult } from '../../src/application/game/move-result';
import type { GeometryFactory } from '../../src/domain/engine/geometry/geometry-factory';
import { Turns } from '../../src/domain/engine/geometry/turns';
import { LevelId } from '../../src/domain/progress/level-id';
import { Stars } from '../../src/domain/progress/stars';
import { GameId } from '../../src/domain/shared/game-id';
import { TopologyId } from '../../src/domain/shared/topology-id';
import { PlaceFitPiece } from '../../src/domain/variants/hexa-fit/fit-move';
import { PieceId } from '../../src/domain/variants/hexa-fit/piece-id';
import { createApiClient } from '../../src/infrastructure/api/client';
import { CompositionRoot } from '../../src/infrastructure/composition-root';
import { InMemoryKeyValueStore } from '../support/adapters/in-memory-key-value-store';
import { InMemorySecretStore } from '../support/adapters/in-memory-secret-store';
import { valueOf } from '../support/application/game-use-cases';
import { RecordingLogger } from '../support/application/recording-logger';
import { withGeometryOf } from '../support/engine/geometry-of';
import { ManualClock } from '../support/engine/manual-clock';
import type { FakeRequest, FakeRoute, FakeRoutes } from '../support/fake-backend';
import { fakeFetch, useFakeFetch, type FakeFetch } from '../support/fake-fetch';

// The Done-when line of #46 (APP-FR-13): «Progress saved in the app appears in the backend entry
// for that user and gameId». The tests run the composition root with the real HTTP client, the
// real gateways, the real session manager and the real local repository. A fake fetch answers as
// hexablock-api does: it keeps one progress entry per user and game. The pact of test/contract/
// checks the same request against hexablock-api.
// The cases stay, because they check the wiring of the root and no use case reaches it
// (#581, #583). Since #518, `FinishGame` hands back the sync after a save, and
// `test/application/finish-game.test.ts` checks that. Only the first case checks that the root
// gives `SyncProgress` to the `FinishGame` of a game session. Only the upload case checks that the
// root gives the sync to `Login`.

const BACKEND = 'http://backend.test';
const FIT = GameId.of('hexa-fit');
const ADA = { username: 'ada', password: 'correct horse battery' };
const USERS: Readonly<Record<string, string>> = {
  ada: '0b6f6a4e-1c2d-4e5f-8a9b-0c1d2e3f4a5b',
};

interface Result {
  readonly levelId: string;
  readonly stars: number;
  readonly moves: number;
  readonly elapsedMs: number;
}

// A backend with accounts, tokens and one progress entry per user and game. The token of a request
// names the user, so an entry proves that the app sent the token of that user.
class ProgressBackend {
  private readonly entries = new Map<string, Map<string, Result>>();

  routes(): FakeRoutes {
    return {
      '/v1/auth/login': (request) => {
        const { username } = JSON.parse(request.body) as { username: string };
        return { status: 200, body: { accessToken: `token-of-${username}` } };
      },
      '/v1/auth/me': (request) => {
        const user = this.userOf(request);
        return user === undefined
          ? { status: 401, body: { statusCode: 401 } }
          : { status: 200, body: { userId: user } };
      },
      '/v1/progress': (request) => this.sync(request),
    };
  }

  // The results of the entry of `user` and `gameId`, in the order of their level ids.
  resultsOf(user: string, gameId: string): Result[] {
    const entry = this.entries.get(`${user}|${gameId}`);
    return [...(entry?.values() ?? [])].sort((a, b) => a.levelId.localeCompare(b.levelId));
  }

  private userOf(request: FakeRequest): string | undefined {
    const token = String(request.headers.authorization ?? '').replace(/^Bearer /, '');
    return USERS[token.replace(/^token-of-/, '')];
  }

  private sync(request: FakeRequest): FakeRoute {
    const user = this.userOf(request);
    if (user === undefined) return { status: 401, body: { statusCode: 401 } };
    const body = JSON.parse(request.body) as { gameId: string; results?: Result[] };
    const key = `${user}|${body.gameId}`;
    const entry = this.entries.get(key) ?? new Map<string, Result>();
    for (const result of body.results ?? []) entry.set(result.levelId, result);
    this.entries.set(key, entry);
    return {
      status: 200,
      body: {
        gameId: body.gameId,
        highScore: null,
        updatedAt: '2026-11-27T10:00:00.000Z',
        results: [...entry.values()],
      },
    };
  }
}

// Wins `fit-01` through the use cases of `root` and gives the last response to the result
// presenter of a new session of the root, as the game screen does. The witness takes 3 moves.
async function winFit01(root: CompositionRoot): Promise<void> {
  await withGeometryOf(fit01.topology, {
    use: async <TCoord>(geometry: GeometryFactory<TCoord>) => {
      const { startGame, applyMove } = root.gameUseCases(FIT, TopologyId.hex);
      valueOf(await startGame.execute({ levelId: LevelId.of(fit01.levelId) }));
      let last: MoveResult<unknown, unknown> | undefined;
      for (const entry of fit01.section.witness) {
        const move = new PlaceFitPiece(
          PieceId.of(entry.piece),
          Turns.of(entry.rotation),
          geometry.createCoord(entry.at),
        );
        last = valueOf(await applyMove.execute({ move }));
      }
      if (last === undefined) throw new RangeError('The witness holds no move.');
      await root.gameSession(FIT, TopologyId.hex).result.onFinish(last);
    },
  });
}

// The stars of the level `levelId` in the list of the levels of Hexa Fit on the hexagon of `root`,
// or `undefined` when the progress keeps no result of the level.
async function starsOf(root: CompositionRoot, levelId: string): Promise<number | undefined> {
  const levels: LevelSummary[] = valueOf(
    await root.listLevels().execute({ gameId: FIT, figure: TopologyId.hex }),
  ).levels;
  const stars = levels.find((summary) => summary.levelId.equals(LevelId.of(levelId)))?.stars;
  return stars === undefined
    ? undefined
    : [0, 1, 2, 3].find((count) => stars.equals(Stars.of(count)));
}

describe('progress sync through the root', () => {
  let backend: ProgressBackend;
  let fake: FakeFetch;
  let spy: jest.SpyInstance;

  beforeEach(() => {
    backend = new ProgressBackend();
    fake = fakeFetch(backend.routes());
    spy = useFakeFetch(fake);
  });

  afterEach(() => {
    spy.mockRestore();
  });

  const rootOver = (store: InMemoryKeyValueStore, secrets: InMemorySecretStore) =>
    new CompositionRoot({
      clock: new ManualClock(),
      logger: new RecordingLogger(),
      store,
      api: createApiClient(BACKEND),
      secrets,
    });

  it('should_put_the_saved_result_in_the_backend_entry_of_the_user_and_the_game_when_a_signed_in_player_wins_a_level', async () => {
    const root = rootOver(new InMemoryKeyValueStore(), new InMemorySecretStore());
    await root.accountPresenter().onLogin(ADA);

    await winFit01(root);

    expect(backend.resultsOf(USERS.ada!, 'hexa-fit')).toEqual([
      { levelId: 'fit-01', stars: 3, moves: 3, elapsedMs: 0 },
    ]);
  });

  // D27: the progress played with no account merges into the first account that signs in.
  it('should_upload_the_progress_played_with_no_account_when_the_player_signs_in', async () => {
    const root = rootOver(new InMemoryKeyValueStore(), new InMemorySecretStore());
    await winFit01(root);

    await root.accountPresenter().onLogin(ADA);

    expect(backend.resultsOf(USERS.ada!, 'hexa-fit')).toEqual([
      { levelId: 'fit-01', stars: 3, moves: 3, elapsedMs: 0 },
    ]);
  });

  it('should_move_the_progress_played_with_no_account_into_the_account_when_the_player_signs_in', async () => {
    const store = new InMemoryKeyValueStore();
    const root = rootOver(store, new InMemorySecretStore());
    await winFit01(root);

    await root.accountPresenter().onLogin(ADA);

    await expect(store.get('progress:hexa-fit')).resolves.toBeUndefined();
    expect(await starsOf(root, 'fit-01')).toBe(3);
  });
});
