import { ApiLevelRepository } from '../../../../src/adapters/api/api-level-repository';
import { BundledLevelRepository } from '../../../../src/adapters/bundled-level-repository';
import { CombinedLevelRepository } from '../../../../src/adapters/combined-level-repository';
import { LocalAchievementCounterRepository } from '../../../../src/adapters/local-achievement-counter-repository';
import { LocalProgressRepository } from '../../../../src/adapters/local-progress-repository';
import type { Achievement } from '../../../../src/application/achievements/achievement';
import type { AchievementSummary } from '../../../../src/application/achievements/list-achievements';
import type { AchievementCounterRepository } from '../../../../src/application/ports/achievement-counter-repository';
import { ProgressOwner } from '../../../../src/application/ports/progress-owner';
import type { LevelRepository } from '../../../../src/application/ports/level-repository';
import type { ProgressRepository } from '../../../../src/application/ports/progress-repository';
import type { Result } from '../../../../src/application/result';
import type { AchievementCounters } from '../../../../src/domain/achievements/achievement-counters';
import type { GameId } from '../../../../src/domain/shared/game-id';
import { InMemoryKeyValueStore } from '../../adapters/in-memory-key-value-store';
import { AnsweringLevelsApi } from '../../adapters/levels-api-double';
import { saveIn } from '../../adapters/saved-progress';
import type { LevelData } from '../../contracts/level-repository-contract';
import { AchievementBrokenCountersDouble } from '../../doubles/achievement-broken-counters-double';
import { delivered } from '../../engine/value-receiver';
import { AchievementProgressMother } from '../../mothers/achievement-progress-mother';
import { LevelFileMother } from '../../mothers/level-file-mother';
import { ProgressMother } from '../../mothers/progress-mother';
import { BrokenProgressRepository } from '../saved-progress/broken-progress-repository';
import { TestingApi } from '../testing-api';
import { listAchievementsOver } from '../wiring/progress-wiring';

// The ids and the statuses of a success, or the code of a failure.
function rowsOf(result: Result<AchievementSummary[]>): [string, boolean][] | string {
  return result.ok ? result.value.map(({ id, completed }) => [id, completed]) : result.error.code;
}

// The Testing API of `ListAchievements` (issue #495). By default it runs the real
// `BundledLevelRepository` over the invented level files of `LevelFileMother`, so no bundled level
// is read (#639), and the real local repositories of the progress and of the counters over a
// store in memory. No game has saved progress or counters.
export class ListAchievementsTestingApi extends TestingApi<AchievementSummary[]> {
  private readonly store = new InMemoryKeyValueStore();
  private readonly progress = new LocalProgressRepository(this.store);
  private readonly counters = new LocalAchievementCounterRepository(this.store);
  private levels: LevelRepository = new BundledLevelRepository(LevelFileMother.inventedLevels());
  private listedProgress: ProgressRepository = this.progress;
  private listedCounters: AchievementCounterRepository = this.counters;
  private achievements: readonly Achievement[] = [];
  private files: readonly string[] = [];

  givenTheAchievements(...achievements: Achievement[]): this {
    this.achievements = achievements;
    return this;
  }

  // The backend has answered `level`, joined with the level files.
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

  // A saved result of each level of `levelIds` of `gameId`. A level with zero stars is won too.
  givenTheLevelsWon(gameId: GameId, levelIds: readonly string[], stars = 3): this {
    return this.arrange(() =>
      saveIn(this.progress, AchievementProgressMother.wonInThreeMoves(gameId, levelIds, stars)),
    );
  }

  // A saved result with `stars` stars and 3 moves of every level file of `gameId`.
  givenEveryLevelFileWonInThreeMoves(gameId: GameId, stars = 3): this {
    return this.arrange(async () => {
      const ids = await this.fileIds(gameId);
      await saveIn(this.progress, AchievementProgressMother.wonInThreeMoves(gameId, ids, stars));
    });
  }

  // A saved result with `stars` stars of every level file of `gameId`, and of `others`.
  givenEveryLevelFileWon(gameId: GameId, stars: number, ...others: string[]): this {
    return this.arrange(async () => {
      const ids = await this.fileIds(gameId);
      await saveIn(this.progress, ProgressMother.won(gameId, stars, ...ids, ...others));
    });
  }

  givenTheSavedCounters(counters: AchievementCounters): this {
    return this.arrange(() => this.counters.save(ProgressOwner.anonymous, counters));
  }

  async whenTheCountersAreSaved(counters: AchievementCounters): Promise<this> {
    await this.arranged();
    await this.counters.save(ProgressOwner.anonymous, counters);
    return this;
  }

  givenACounterStoreThatCannotBeRead(): this {
    this.listedCounters = new AchievementBrokenCountersDouble();
    return this;
  }

  givenAProgressStoreThatCannotBeRead(): this {
    this.listedProgress = new BrokenProgressRepository();
    return this;
  }

  whenTheAchievementsAreListed(): Promise<this> {
    return this.act(() =>
      listAchievementsOver(
        this.levels,
        this.listedProgress,
        this.listedCounters,
        this.achievements,
      ).execute({}),
    );
  }

  // The id and the status of each achievement, in the order of the list.
  thenTheRowsAre(...rows: [string, boolean][]): this {
    expect(rowsOf(this.result())).toEqual(rows);
    return this;
  }

  // The achievements of every list, in call order.
  thenTheSummariesAre(...expected: AchievementSummary[][]): this {
    expect(this.results().map((result) => result.ok && result.value)).toEqual(expected);
    return this;
  }

  // The count of the level files that the last `givenEveryLevelFile...` step read.
  thenTheLevelFilesCounted(count: number): this {
    expect(this.files).toHaveLength(count);
    return this;
  }

  // The ids of the level files of `gameId` on every figure.
  private async fileIds(gameId: GameId): Promise<readonly string[]> {
    const levels = await new BundledLevelRepository(LevelFileMother.inventedLevels()).list(gameId);
    this.files = levels.map((level) => delivered(level.levelId()));
    return this.files;
  }
}
