/** @jest-environment node */
import { ApiLevelRepository } from '../../src/adapters/api/api-level-repository';
import type { LevelsDto } from '../../src/adapters/api/levels-api';
import { BundledLevelRepository } from '../../src/adapters/bundled-level-repository';
import { CombinedLevelRepository } from '../../src/adapters/combined-level-repository';
import { LevelGameFactories } from '../../src/adapters/level-game-factories';
import fit01 from '../../src/adapters/levels/fit/fit-01.json';
import fit02 from '../../src/adapters/levels/fit/fit-02.json';
import fit03 from '../../src/adapters/levels/fit/fit-03.json';
import { LocalProgressRepository } from '../../src/adapters/local-progress-repository';
import { StartGame } from '../../src/application/game/start-game';
import type { LevelList } from '../../src/application/levels/level-summary';
import { ListLevels } from '../../src/application/levels/list-levels';
import type { LevelRepository } from '../../src/application/ports/level-repository';
import { HexGeometry } from '../../src/domain/engine/geometry/hex-geometry';
import type { HexCoord } from '../../src/domain/engine/geometry/hex-topology';
import { LevelDefinition } from '../../src/domain/progress/level-definition';
import { LevelId } from '../../src/domain/progress/level-id';
import { GameId } from '../../src/domain/shared/game-id';
import { TopologyId } from '../../src/domain/shared/topology-id';
import { fitLevelVariant } from '../../src/domain/variants/hexa-fit/fit-level-variant';
import type { FitMove } from '../../src/domain/variants/hexa-fit/fit-move';
import type { FitState } from '../../src/domain/variants/hexa-fit/fit-state';
import type { PieceId } from '../../src/domain/variants/hexa-fit/piece-id';
import { InMemoryKeyValueStore } from '../support/adapters/in-memory-key-value-store';
import {
  AnsweringLevelsApi,
  DeferredLevelsApi,
  flushPromises,
  levelsAnswer,
} from '../support/adapters/levels-api-double';
import { MemoryGameRepository, valueOf } from '../support/application/game-use-cases';
import { ManualClock } from '../support/engine/manual-clock';
import { CountingMatchIds } from '../support/engine/match-id';
import { delivered } from '../support/engine/value-receiver';
import type { LevelData } from '../support/contracts/level-repository-contract';
import { fitLevelFile } from '../support/variants/hexa-fit/fit-level-file';
import { sortLevelFile } from '../support/variants/hexa-sort/sort-level-file';

// Issue #579, cases R8 and R9: the levels that the use cases read when the backend has levels.
// R8 (LVL-12): `ListLevels` and `StartGame` run over the real `CombinedLevelRepository`, which
// joins the bundled files and the real `ApiLevelRepository` over a stub transport. A backend copy
// of `fit-01` holds the figure of `fit-02` and the order 16, so a list or a start that took it
// would show it. Each case answers the backend before the use cases run.
// R9 (LVL-17): `ListLevels` runs over the real `ApiLevelRepository` alone.

const FIT = GameId.of('hexa-fit');
const HEX = { gameId: FIT, figure: TopologyId.hex };

// The text of the id of each listed level, in the order of the list.
const idsOf = (list: LevelList) => list.levels.map(({ levelId }) => delivered(levelId));

// `ListLevels` and `StartGame` of Hexa Fit on the hexagon over `levels`, with no saved progress.
function useCasesOver(levels: LevelRepository) {
  const geometry = new HexGeometry();
  const variant = fitLevelVariant(geometry, new ManualClock());
  const games = new MemoryGameRepository<
    PieceId,
    HexCoord,
    FitMove<HexCoord>,
    FitState<HexCoord>
  >();
  const progress = new LocalProgressRepository(new InMemoryKeyValueStore());
  const factories = new LevelGameFactories(
    FIT,
    variant.factoryOf(LevelDefinition.of(fit01)),
    new CountingMatchIds(),
    levels,
    variant,
  );
  return {
    listLevels: new ListLevels(levels, progress),
    startGame: new StartGame(factories, games, levels, progress, FIT, TopologyId.hex),
  };
}

// The bundled files `fit-01` of the version `bundledVersion`, `fit-02` and `fit-03`, joined with a
// backend that has answered a copy of `fit-01` of the version `backendVersion`.
async function levelsWithBackendCopy(bundledVersion: number, backendVersion: number) {
  const backendCopy = { ...fit02, levelId: 'fit-01', order: 16, version: backendVersion };
  const backend = new ApiLevelRepository(new AnsweringLevelsApi([backendCopy]));
  await backend.refresh();
  return new CombinedLevelRepository(
    new BundledLevelRepository([{ ...fit01, version: bundledVersion }, fit02, fit03]),
    backend,
  );
}

// The listed levels and the size of the figure of a started `fit-01`.
async function listedAndStarted(levels: LevelRepository) {
  const { listLevels, startGame } = useCasesOver(levels);
  const listed = valueOf(await listLevels.execute(HEX));
  const started = valueOf(await startGame.execute({ levelId: LevelId.of('fit-01') }));
  return { listed: idsOf(listed), figure: started.freeSpaces.length };
}

// The bundled `fit-01` comes first and has a figure of 6 cells. The figure of `fit-02` has 7.
const BUNDLED_COPY = { listed: ['fit-01', 'fit-02', 'fit-03'], figure: 6 };

describe('ListLevels and StartGame with a backend copy of a bundled level', () => {
  it('should_start_the_bundled_copy_when_the_backend_copy_has_the_same_version', async () => {
    const answer = await listedAndStarted(await levelsWithBackendCopy(1, 1));

    expect(answer).toEqual(BUNDLED_COPY);
  });

  it('should_start_the_bundled_copy_when_the_backend_copy_has_a_lower_version', async () => {
    const answer = await listedAndStarted(await levelsWithBackendCopy(2, 1));

    expect(answer).toEqual(BUNDLED_COPY);
  });
});

describe('ListLevels with a backend refresh that fails', () => {
  // The first answer holds `fit-16`. The next refresh, which the first list starts, answers
  // a body that is no answer of the levels. The third request stays pending.
  it('should_list_the_last_good_levels_when_a_later_refresh_answers_a_body_that_cannot_be_read', async () => {
    const api = new DeferredLevelsApi();
    const backend = new ApiLevelRepository(api);
    const listLevels = new ListLevels(
      backend,
      new LocalProgressRepository(new InMemoryKeyValueStore()),
    );
    const first = backend.refresh();
    api.answer(levelsAnswer([{ ...fitLevelFile(), levelId: 'fit-16', order: 16 }]));
    await first;
    const before = valueOf(await listLevels.execute(HEX));

    api.answer('<!doctype html><title>Bad gateway</title>' as unknown as LevelsDto);
    await flushPromises();
    const after = valueOf(await listLevels.execute(HEX));

    expect([idsOf(before), idsOf(after)]).toEqual([['fit-16'], ['fit-16']]);
    expect(api.calls()).toBe(3);
  });
});

// Issue #496: the backend answer comes from outside the app. An answer with one level or one
// unavailable id that breaks the common part of the level format counts as a failed refresh,
// so the adapter keeps no part of it and `ListLevels` lists no backend level.
describe('ListLevels with a backend answer that breaks the level format', () => {
  const good = { ...fitLevelFile(), levelId: 'fit-16', order: 16 };
  const { section: _section, ...noSection } = { ...fitLevelFile(), levelId: 'fit-17' };

  it.each([
    { levels: [good, noSection], unavailable: [] },
    { levels: [good, { ...good, levelId: 'fit-17', order: 0 }], unavailable: [] },
    { levels: [good, { ...good, levelId: 'fit-17', version: 0 }], unavailable: [] },
    { levels: [good, { ...good, levelId: ' ' }], unavailable: [] },
    { levels: [good, { ...good, levelId: 'fit-17', topology: 'pentagon' }], unavailable: [] },
    {
      levels: [good],
      unavailable: [{ gameId: 'hexa-fit', levelId: ' ', reason: 'witness-not-exact' }],
    },
  ])(
    'should_list_no_backend_level_when_the_answer_holds_a_level_that_breaks_the_format',
    async ({ levels, unavailable }) => {
      const backend = new ApiLevelRepository(
        new AnsweringLevelsApi(levels as unknown as LevelData[], unavailable),
      );
      await backend.refresh();
      const listLevels = new ListLevels(
        backend,
        new LocalProgressRepository(new InMemoryKeyValueStore()),
      );

      const listed = valueOf(await listLevels.execute(HEX));

      expect(idsOf(listed)).toEqual([]);
    },
  );
});

describe('ListLevels over the backend levels of two games', () => {
  // Issue #581: one answer of the backend holds the rows of every game. The list of a game
  // gives only its own levels and its own unavailable levels.
  it('should_list_only_the_levels_and_the_unavailable_levels_of_the_game_when_the_answer_holds_two_games', async () => {
    const backend = new ApiLevelRepository(
      new AnsweringLevelsApi(
        [
          { ...fitLevelFile(), levelId: 'fit-16', order: 16 },
          { ...sortLevelFile(), levelId: 'sort-16', order: 16 },
        ],
        [
          { gameId: 'hexa-fit', levelId: 'fit-17', reason: 'piece-area-mismatch' },
          { gameId: 'hexa-sort', levelId: 'sort-17', reason: 'piece-area-mismatch' },
        ],
      ),
    );
    await backend.refresh();
    const listLevels = new ListLevels(
      backend,
      new LocalProgressRepository(new InMemoryKeyValueStore()),
    );

    const list = valueOf(await listLevels.execute(HEX));

    expect(idsOf(list)).toEqual(['fit-16']);
    expect(list.unavailable.map((levelId) => delivered(levelId))).toEqual(['fit-17']);
  });
});
