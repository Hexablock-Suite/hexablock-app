/** @jest-environment node */
import { ApiLevelRepository } from '../../src/adapters/api/api-level-repository';
import type { LevelsApi } from '../../src/adapters/api/levels-api';
import { BundledLevelRepository } from '../../src/adapters/bundled-level-repository';
import { CombinedLevelRepository } from '../../src/adapters/combined-level-repository';
import type { LevelRepository } from '../../src/application/ports/level-repository';
import { GameId } from '../../src/domain/shared/game-id';
import { LevelDefinition } from '../../src/domain/progress/level-definition';
import { AnsweringLevelsApi } from '../support/adapters/levels-api-double';
import {
  describeLevelRepositoryContract,
  type LevelData,
} from '../support/contracts/level-repository-contract';
import { fitLevelFile } from '../support/variants/hexa-fit/fit-level-file';

// `CombinedLevelRepository` joins the bundled levels and the levels of the backend
// (APP-FR-15, A6, #48 and #307). The tests join a `BundledLevelRepository` over the
// given files and an `ApiLevelRepository` over a transport double that has answered.
// The domain service `ChooseLevelCopies` holds the rule of DS-11 since #564, so its cases are in
// `test/domain/progress/choose-level-copies.test.ts`.
describeLevelRepositoryContract(
  'CombinedLevelRepository',
  (levels) =>
    new CombinedLevelRepository(
      new BundledLevelRepository(levels),
      new ApiLevelRepository(new AnsweringLevelsApi([])),
    ),
);

const FIT = GameId.of('hexa-fit');
const SORT = GameId.of('hexa-sort');

// A Fit level with the id `levelId`, the order `order` and the version `version`.
const fitLevel = (levelId: string, order: number, version = 1): LevelData => ({
  ...fitLevelFile(),
  levelId,
  order,
  version,
});

// The bundled files `bundled` joined with the backend of the transport `backend`, after the
// backend has answered once.
async function combined(
  bundled: readonly LevelData[],
  backend: LevelsApi,
): Promise<CombinedLevelRepository> {
  const api = new ApiLevelRepository(backend);
  await api.refresh();
  return new CombinedLevelRepository(new BundledLevelRepository(bundled), api);
}

describe('CombinedLevelRepository', () => {
  // The check of APP-FR-15 and the Done when of #48: a backend repository that rejects counts as
  // a backend with no level, so every bundled level lists and opens, and no level is unavailable.
  it('should_give_every_bundled_level_when_the_backend_repository_rejects', async () => {
    const failure = new Error('The backend repository failed.');
    const broken: LevelRepository = {
      list: () => Promise.reject(failure),
      levelOf: () => Promise.reject(failure),
      unavailable: () => Promise.reject(failure),
    };
    const repository = new CombinedLevelRepository(new BundledLevelRepository(), broken);
    const bundled = new BundledLevelRepository();

    for (const game of [FIT, SORT]) {
      const expected = await bundled.list(game);
      const listed = await repository.list(game);
      const found = await Promise.all(
        expected.map((level) => repository.levelOf(game, level.levelId())),
      );

      expect(listed).toHaveLength(expected.length);
      expect(expected.every((level, at) => level.equals(listed[at] as LevelDefinition))).toBe(true);
      expect(found.every((level, at) => level?.equals(expected[at] as LevelDefinition))).toBe(true);
      await expect(repository.unavailable(game)).resolves.toEqual([]);
    }
  });

  // The bundled levels stay the source of truth: a broken bundled file still fails the call,
  // as it does with no backend.
  it('should_reject_the_list_when_a_bundled_file_is_broken_and_the_backend_answers', async () => {
    const repository = await combined(
      [{ ...fitLevel('fit-01', 1), topology: 'hexagon' }],
      new AnsweringLevelsApi([fitLevel('fit-16', 16)]),
    );

    await expect(repository.list(FIT)).rejects.toThrow(
      new RangeError('Unknown topology: hexagon.'),
    );
  });
});
