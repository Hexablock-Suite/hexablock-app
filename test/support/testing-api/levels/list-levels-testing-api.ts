import { BundledLevelRepository } from '../../../../src/adapters/bundled-level-repository';
import { LocalProgressRepository } from '../../../../src/adapters/local-progress-repository';
import type { LevelList } from '../../../../src/application/levels/level-summary';
import type { ListLevelsRequest } from '../../../../src/application/levels/list-levels';
import type { LevelRepository } from '../../../../src/application/ports/level-repository';
import type { ProgressRepository } from '../../../../src/application/ports/progress-repository';
import { Result } from '../../../../src/application/result';
import { AchievementCount } from '../../../../src/domain/achievements/achievement-count';
import { HexGeometry } from '../../../../src/domain/engine/geometry/hex-geometry';
import type { GameProgress } from '../../../../src/domain/progress/game-progress';
import type { LevelId } from '../../../../src/domain/progress/level-id';
import type { GameResult } from '../../../../src/domain/progress/progress-model';
import { Stars } from '../../../../src/domain/progress/stars';
import type { GameId } from '../../../../src/domain/shared/game-id';
import { TopologyId } from '../../../../src/domain/shared/topology-id';
import { FitFactory } from '../../../../src/domain/variants/hexa-fit/fit-factory';
import { FitLevelBuilder } from '../../../../src/domain/variants/hexa-fit/fit-level-builder';
import { InMemoryKeyValueStore } from '../../adapters/in-memory-key-value-store';
import { saveIn } from '../../adapters/saved-progress';
import { ManualClock } from '../../engine/manual-clock';
import { delivered } from '../../engine/value-receiver';
import { GameIdMother } from '../../mothers/game-id-mother';
import { fitLevelFile } from '../../variants/hexa-fit/fit-level-file';
import { BrokenProgressRepository } from '../saved-progress/broken-progress-repository';
import { TestingApi } from '../testing-api';
import { listLevelsOver, saveProgressOver } from '../wiring/progress-wiring';
import { rowOf, type Row } from './level-rows';
import { levelDefinitionOf } from '../../../../src/adapters/level-file-section';
import { FitSectionReader } from '../../../../src/adapters/fit-section-reader';
import type { SavedProgress } from '../../../../src/application/progress/save-progress';

type LevelFiles = NonNullable<ConstructorParameters<typeof BundledLevelRepository>[0]>;

// A level repository that rejects each call with `error`.
function brokenLevels(error: Error): LevelRepository {
  return {
    list: () => Promise.reject(error),
    unavailable: () => Promise.reject(error),
  };
}

// The rows of a success, or the code of a failure.
function rowsOf(result: Result<LevelList>): Row[] | string {
  return result.ok ? result.value.levels.map(rowOf) : result.error.code;
}

// Each level of a success with whether it offers its leaderboard (LEA-05), or the code of a failure.
function offersOf(result: Result<LevelList>): [string, boolean][] | string {
  return result.ok
    ? result.value.levels.map((summary) => [delivered(summary.levelId), summary.offersLeaderboard])
    : result.error.code;
}

// The text of each unavailable level of a success (#307), or the code of a failure.
function unavailableOf(result: Result<LevelList>): string[] | string {
  return result.ok
    ? result.value.unavailable.map((levelId) => delivered(levelId))
    : result.error.code;
}

// The ids of the bundled Fit levels of the hexagon after the first two, in the order
// of the repository. The levels of the square and of the triangle (#354) are not on the list
// of the hexagon.
async function laterFitIds(): Promise<string[]> {
  const levels = await new BundledLevelRepository().list(GameIdMother.fit());
  return levels
    .filter((level) => level.isPlayedOn(TopologyId.hex))
    .slice(2)
    .map((level) => delivered(level.levelId()));
}

// The progress model of Fit that counts the stars with the thresholds of `fit-01`.
function fit01Model() {
  const geometry = new HexGeometry();
  const level = levelDefinitionOf(fitLevelFile()).buildWith(
    new FitLevelBuilder(geometry),
    new FitSectionReader(geometry),
  );
  return new FitFactory(geometry, level, new ManualClock()).createProgressModel();
}

// The Testing API of `ListLevels` (issue #495). By default it runs the real bundled levels and
// the real local repository over a store in memory. `SaveProgress` of the first Fit level saves
// into the same local progress.
export class ListLevelsTestingApi extends TestingApi<LevelList> {
  private readonly progress = new LocalProgressRepository(new InMemoryKeyValueStore());
  private readonly save = saveProgressOver(this.progress, fit01Model(), GameIdMother.fit());
  private levels: LevelRepository = new BundledLevelRepository();
  private listedProgress: ProgressRepository = this.progress;
  private readonly saves: Result<SavedProgress>[] = [];
  private later: string[] = [];

  givenOnlyTheLevelFiles(...files: LevelFiles): this {
    this.levels = new BundledLevelRepository(files);
    return this;
  }

  // The repository names `levelIds` as the unavailable levels of the game `gameId` (#307).
  givenTheUnavailableLevels(gameId: GameId, ...levelIds: LevelId[]): this {
    const levels = this.levels;
    this.levels = {
      list: (asked) => levels.list(asked),
      unavailable: async (asked) => (asked.equals(gameId) ? levelIds : []),
    };
    return this;
  }

  givenALevelStoreThatThrows(error: Error): this {
    this.levels = brokenLevels(error);
    return this;
  }

  givenAProgressStoreThatThrows(error: Error): this {
    this.listedProgress = new BrokenProgressRepository(error);
    return this;
  }

  givenTheSavedProgress(progress: GameProgress): this {
    return this.arrange(() => saveIn(this.progress, progress));
  }

  // The first Fit level is already won before this ListLevels scenario begins.
  givenTheFirstFitLevelWasWon(result: GameResult): this {
    return this.arrange(async () => {
      this.saves.push(await this.save.execute(result));
    });
  }

  // A level is won when `SaveProgress` saves its result.
  async whenAPlayOfTheFirstFitLevelIsSaved(result: GameResult): Promise<this> {
    await this.arranged();
    this.saves.push(await this.save.execute(result));
    return this;
  }

  whenTheLevelsAreListed(request: ListLevelsRequest): Promise<this> {
    return this.act(() => listLevelsOver(this.levels, this.listedProgress).execute(request));
  }

  protected override async observe(): Promise<void> {
    this.later = await laterFitIds();
  }

  thenTheSaveSucceeds(answer: Result<SavedProgress>): this {
    expect(this.saves.at(-1)).toEqual(answer);
    return this;
  }

  thenTheRowsAre(...rows: Row[]): this {
    expect(rowsOf(this.result())).toEqual(rows);
    return this;
  }

  // The rows are `first` and then every later bundled Fit level of the hexagon, locked.
  thenTheRowsBeforeTheLockedLaterLevelsAre(...first: Row[]): this {
    expect(rowsOf(this.result())).toEqual([
      ...first,
      ...this.later.map((level) => ({ level, status: 'locked' })),
    ]);
    return this;
  }

  thenTheFirstLaterLevelIs(levelId: string): this {
    expect(this.later[0]).toBe(levelId);
    return this;
  }

  // The offers are `first` and then no offer of every later bundled Fit level of the hexagon.
  thenTheLeaderboardOffersBeforeTheLaterLevelsAre(...first: [string, boolean][]): this {
    expect(offersOf(this.result())).toEqual([
      ...first,
      ...this.later.map((level) => [level, false]),
    ]);
    return this;
  }

  thenTheRowsContain(row: Row): this {
    expect(rowsOf(this.result())).toContainEqual(row);
    return this;
  }

  thenTheLeaderboardOffersContain(offer: [string, boolean]): this {
    expect(offersOf(this.result())).toContainEqual(offer);
    return this;
  }

  // The sum of the kept stars of each answer, in call order (#679).
  thenTheStarSumsAre(...sums: number[]): this {
    expect(
      this.results().map((result) =>
        result.ok ? delivered(result.value.stars) : result.error.code,
      ),
    ).toEqual(sums);
    return this;
  }

  thenTheCompletedCountsAre(...counts: number[]): this {
    expect(
      this.results().map((result) =>
        result.ok ? delivered(result.value.completed) : result.error.code,
      ),
    ).toEqual(counts);
    return this;
  }

  thenTheAnswersAre(...answers: Result<LevelList>[]): this {
    expect(this.results()).toEqual(answers);
    return this;
  }

  // The one answer is a success with no level, no unavailable level, no star and no completed
  // level.
  thenTheOnlyAnswerIsAnEmptyList(): this {
    const none = AchievementCount.of(0);
    return this.thenTheAnswersAre(
      Result.success({ levels: [], unavailable: [], stars: Stars.of(0), completed: none }),
    );
  }

  // The rows of each answer, in call order, with the label of its call.
  thenTheLabelledRowsAre(labels: readonly string[], expected: [string, Row[]][]): this {
    expect(this.results().map((result, index) => [labels[index], rowsOf(result)])).toEqual(
      expected,
    );
    return this;
  }

  thenTheRowsAndTheUnavailableLevelsAre(rows: Row[], unavailable: string[]): this {
    expect([rowsOf(this.result()), unavailableOf(this.result())]).toEqual([rows, unavailable]);
    return this;
  }

  thenItFailsWithTheDetails(details: [string, string, unknown]): this {
    const result = this.result();
    expect(
      result.ok ? 'success' : [result.error.code, result.error.message, result.error.cause],
    ).toEqual(details);
    return this;
  }

  // The listed levels of every answer, each after the label of its call, are `expected`.
  thenTheListedLevelsAre(labels: readonly string[], expected: readonly string[]): this {
    const listed = this.results().flatMap((result, index) => {
      const rows = rowsOf(result);
      if (typeof rows === 'string') throw new Error(rows);
      return rows.map(({ level }) => `${labels[index]} ${level}`);
    });
    expect(listed.sort()).toEqual([...expected].sort());
    return this;
  }
}
