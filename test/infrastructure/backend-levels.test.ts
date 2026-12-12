/** @jest-environment node */
import type { LevelsApi } from '../../src/adapters/api/levels-api';
import { BundledLevelRepository } from '../../src/adapters/bundled-level-repository';
import { LocalProgressRepository } from '../../src/adapters/local-progress-repository';
import { GameProgress } from '../../src/domain/progress/game-progress';
import { LevelId } from '../../src/domain/progress/level-id';
import { ProgressRecord } from '../../src/domain/progress/progress-model';
import { Stars } from '../../src/domain/progress/stars';
import { GameId } from '../../src/domain/shared/game-id';
import { Score } from '../../src/domain/shared/score';
import { TopologyId } from '../../src/domain/shared/topology-id';
import { CompositionRoot } from '../../src/infrastructure/composition-root';
import { InMemoryKeyValueStore } from '../support/adapters/in-memory-key-value-store';
import {
  AnsweringLevelsApi,
  backendWithLevels,
  DeferredLevelsApi,
  flushPromises,
  UnreachableLevelsApi,
} from '../support/adapters/levels-api-double';
import { saveIn } from '../support/adapters/saved-progress';
import { errorOf, valueOf } from '../support/application/game-use-cases';
import { RecordingLogger } from '../support/application/recording-logger';
import { delivered } from '../support/engine/value-receiver';
import { ManualClock } from '../support/engine/manual-clock';
import { LevelFileMother } from '../support/mothers/level-file-mother';

// Issues #48 and #307 through the composition root. The root takes the transport of the levels
// in its driver `api`, and the tests give it a transport double in place of HTTP. The root joins
// the bundled levels and the backend levels for every use case of the levels, and it starts one
// request of the levels when it builds the backend repository. No use case waits for that
// request (D27): `flushPromises()` lets the answer of a double arrive before a use case runs.

const FIT = GameId.of('hexa-fit');
const SORT = GameId.of('hexa-sort');

// A root over the store `store` and the transport of the levels `levels`.
function rootOver(levels: LevelsApi, store = new InMemoryKeyValueStore()): CompositionRoot {
  return new CompositionRoot({
    clock: new ManualClock(),
    logger: new RecordingLogger(),
    store,
    api: backendWithLevels(levels),
  });
}

// A root whose backend lists the Fit level `levelId` as unavailable and gives no other level.
async function rootWithUnavailable(levelId: string): Promise<CompositionRoot> {
  const root = rootOver(
    new AnsweringLevelsApi([], [{ gameId: 'hexa-fit', levelId, reason: 'invalid-section' }]),
  );
  await flushPromises();
  return root;
}

// Saves a won result with one star of each level of `levelIds` of the game `gameId`.
async function saveWon(store: InMemoryKeyValueStore, gameId: GameId, levelIds: readonly LevelId[]) {
  const saved = GameProgress.start(gameId);
  for (const levelId of levelIds) {
    saved.recordLevel(
      ProgressRecord.of({ gameId, score: Score.of(0), levelId, stars: Stars.of(1) }),
    );
  }
  await saveIn(new LocalProgressRepository(store), saved);
}

// Lists the levels of Fit and Sort on every figure through the root, and starts each listed
// level. It gives one line per level: its id and `started` or the code of the failure.
async function startEveryListedLevel(root: CompositionRoot): Promise<string[]> {
  const started: string[] = [];
  for (const gameId of [FIT, SORT]) {
    for (const figure of root.figures()) {
      const listed = await root.listLevels().execute({ gameId, figure });
      for (const { levelId } of listed.ok ? listed.value.levels : []) {
        const start = await root.gameUseCases(gameId, figure).startGame.execute({ levelId });
        started.push(`${delivered(levelId)} ${start.ok ? 'started' : start.error.code}`);
      }
    }
  }
  return started.sort();
}

// The line of each bundled level of Fit and Sort, as `startEveryListedLevel()` gives it when
// every level starts. It also saves a won result of every bundled level in `store`, so no level
// is locked.
async function everyBundledLevelStarted(store: InMemoryKeyValueStore): Promise<string[]> {
  const expected: string[] = [];
  for (const gameId of [FIT, SORT]) {
    const bundled = await new BundledLevelRepository().list(gameId);
    if (bundled.length === 0) throw new RangeError('The app bundles no level of the game.');
    await saveWon(
      store,
      gameId,
      bundled.map((level) => level.levelId()),
    );
    expected.push(...bundled.map((level) => `${delivered(level.levelId())} started`));
  }
  return expected.sort();
}

describe('backend levels in the composition root', () => {
  // Done when of #48 and the check of APP-FR-15: with the network off, every bundled level opens.
  // The rule is about the levels that the app bundles, so the case reads the real level files.
  it('should_list_and_start_every_bundled_level_when_the_backend_does_not_answer', async () => {
    const api = new UnreachableLevelsApi();
    const store = new InMemoryKeyValueStore();
    const root = rootOver(api, store);
    const expected = await everyBundledLevelStarted(store);
    await flushPromises();
    if (api.calls() === 0) throw new RangeError('The root asked the backend for no level.');

    const started = await startEveryListedLevel(root);

    expect(started).toEqual(expected);
  });

  // D27: no screen waits for the network. While the request of the levels hangs, every bundled
  // level still lists and starts.
  it('should_list_and_start_every_bundled_level_when_the_request_of_the_levels_hangs', async () => {
    const api = new DeferredLevelsApi();
    const store = new InMemoryKeyValueStore();
    const root = rootOver(api, store);
    const expected = await everyBundledLevelStarted(store);

    const started = await startEveryListedLevel(root);

    expect(started).toEqual(expected);
    expect(api.calls()).toBe(1);
  });

  // The check of APP-FR-15: with a bundled copy and a backend copy of one level, the copy with
  // the higher `version` loads (DS-11). The backend copy of `fit-01` holds another figure, so the
  // spaces of the board tell which copy the game plays.
  describe('two copies of one level', () => {
    const bundled = LevelFileMother.fit01();
    const { section } = LevelFileMother.secondFit();

    // The number of spaces of a game of `fit-01` when the backend copy has the version `version`.
    async function spacesOfTheGame(version: number): Promise<number> {
      const root = rootOver(new AnsweringLevelsApi([{ ...bundled, version, section }]));
      await flushPromises();
      const start = await root
        .gameUseCases(FIT)
        .startGame.execute({ levelId: LevelId.of(bundled.levelId) });
      return valueOf(start).freeSpaces.length;
    }

    it('should_start_the_backend_copy_when_its_version_is_higher', async () => {
      expect(await spacesOfTheGame(bundled.version + 1)).toBe(section.figure.length);
    });

    it('should_start_the_bundled_copy_when_the_backend_copy_has_the_same_version', async () => {
      expect(await spacesOfTheGame(bundled.version)).toBe(bundled.section.figure.length);
    });
  });

  // Issue #307: a level that the backend lists as unavailable shows apart from the levels, and the
  // player cannot start it. No bundled level has the id `fit-99`.
  it('should_show_an_unavailable_backend_level_apart_when_the_app_has_no_bundled_copy', async () => {
    const presenter = (await rootWithUnavailable('fit-99')).levelSelectorPresenter(
      FIT,
      TopologyId.hex,
    );

    await presenter.onOpen();

    const { unavailable, levels } = presenter.viewModel();
    expect(unavailable?.levels).toMatchObject([
      { id: 'fit-99', completed: false, playable: false },
    ]);
    expect(levels.map(({ id }) => id)).not.toContain('fit-99');
  });

  it('should_refuse_to_start_an_unavailable_backend_level_when_the_app_has_no_bundled_copy', async () => {
    const { startGame } = (await rootWithUnavailable('fit-99')).gameUseCases(FIT);

    const start = await startGame.execute({ levelId: LevelId.of('fit-99') });

    expect(errorOf(start).code).toBe('level-not-found');
  });

  // Issue #307: a bundled copy of a level that the backend lists as unavailable wins. It lists
  // as a level of the game, the section of the unavailable levels does not name it, and it starts.
  // The rule is about the levels that the app bundles, so both cases take the bundled `fit-01`.
  it('should_list_the_bundled_copy_when_the_backend_lists_the_same_level_as_unavailable', async () => {
    const presenter = (await rootWithUnavailable('fit-01')).levelSelectorPresenter(
      FIT,
      TopologyId.hex,
    );

    await presenter.onOpen();

    const { unavailable, levels } = presenter.viewModel();
    expect(unavailable).toBeUndefined();
    expect(levels[0]).toMatchObject({ id: 'fit-01', playable: true });
  });

  it('should_start_the_bundled_copy_when_the_backend_lists_the_same_level_as_unavailable', async () => {
    const { startGame } = (await rootWithUnavailable('fit-01')).gameUseCases(FIT);

    const start = await startGame.execute({ levelId: LevelId.of('fit-01') });

    expect(start).toMatchObject({ ok: true });
  });
});
