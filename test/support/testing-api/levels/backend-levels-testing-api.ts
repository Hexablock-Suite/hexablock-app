import { ApiLevelRepository } from '../../../../src/adapters/api/api-level-repository';
import { BundledLevelRepository } from '../../../../src/adapters/bundled-level-repository';
import { CombinedLevelRepository } from '../../../../src/adapters/combined-level-repository';
import { LocalProgressRepository } from '../../../../src/adapters/local-progress-repository';
import type { LevelList } from '../../../../src/application/levels/level-summary';
import type { LevelRepository } from '../../../../src/application/ports/level-repository';
import type { Result } from '../../../../src/application/result';
import { LevelStatus } from '../../../../src/domain/progress/level-status';
import type { GameProgress } from '../../../../src/domain/progress/game-progress';
import { TopologyId } from '../../../../src/domain/shared/topology-id';
import { InMemoryKeyValueStore } from '../../adapters/in-memory-key-value-store';
import { AnsweringLevelsApi } from '../../adapters/levels-api-double';
import { saveIn } from '../../adapters/saved-progress';
import type { LevelData } from '../../contracts/level-repository-contract';
import { delivered } from '../../engine/value-receiver';
import { GameIdMother } from '../../mothers/game-id-mother';
import { LevelFileMother } from '../../mothers/level-file-mother';
import { TestingApi } from '../testing-api';
import { listLevelsOver } from '../wiring/progress-wiring';

// The text of the id and whether the level is locked, for the last level of a success.
function lastOf(result: Result<LevelList>): [string, boolean] | string {
  if (!result.ok) return result.error.code;
  const last = result.value.levels.at(-1);
  return last === undefined
    ? 'none'
    : [delivered(last.levelId), last.status.equals(LevelStatus.locked)];
}

// The Testing API of `ListLevels` of Hexa Fit on the hexagon over the real `BundledLevelRepository`
// joined with a backend over a stub transport (issue #495). The bundled repository holds the
// invented level files of `LevelFileMother`, so no bundled level is read (#639). The progress is
// the real local repository over a store in memory.
export class BackendLevelsTestingApi extends TestingApi<LevelList> {
  private readonly progress = new LocalProgressRepository(new InMemoryKeyValueStore());
  private levels: LevelRepository = new BundledLevelRepository(LevelFileMother.inventedLevels());

  // The backend has answered `level` before the use case runs.
  givenTheBackendHasTheLevel(level: LevelData): this {
    return this.arrange(async () => {
      const backend = new ApiLevelRepository(new AnsweringLevelsApi([level]));
      await backend.refresh();
      this.levels = new CombinedLevelRepository(
        new BundledLevelRepository(LevelFileMother.inventedLevels()),
        backend,
      );
    });
  }

  givenTheSavedProgress(progress: GameProgress): this {
    return this.arrange(() => saveIn(this.progress, progress));
  }

  whenTheLevelsAreListed(): Promise<this> {
    return this.act(() =>
      listLevelsOver(this.levels, this.progress).execute({
        gameId: GameIdMother.fit(),
        figure: TopologyId.hex,
      }),
    );
  }

  thenTheFirstListHasLevels(count: number): this {
    const first = this.results()[0];
    expect(first?.ok && first.value.levels.length).toBe(count);
    return this;
  }

  // The last level of each list, in call order, with whether it is locked.
  thenTheLastLevelsAre(...expected: [string, boolean][]): this {
    expect(this.results().map(lastOf)).toEqual(expected);
    return this;
  }
}
