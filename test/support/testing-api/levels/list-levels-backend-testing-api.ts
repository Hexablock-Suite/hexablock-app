import { ApiLevelRepository } from '../../../../src/adapters/api/api-level-repository';
import { ApiFailure } from '../../../../src/adapters/api/api-failure';
import type { LevelsDto } from '../../../../src/adapters/api/levels-api';
import { BundledLevelRepository } from '../../../../src/adapters/bundled-level-repository';
import { CombinedLevelRepository } from '../../../../src/adapters/combined-level-repository';
import { LocalProgressRepository } from '../../../../src/adapters/local-progress-repository';
import type { LevelList } from '../../../../src/application/levels/level-summary';
import type { LevelRepository } from '../../../../src/application/ports/level-repository';
import type { Result } from '../../../../src/application/result';
import { HexGeometry } from '../../../../src/domain/engine/geometry/hex-geometry';
import { LevelId } from '../../../../src/domain/progress/level-id';
import { TopologyId } from '../../../../src/domain/shared/topology-id';
import { InMemoryKeyValueStore } from '../../adapters/in-memory-key-value-store';
import { saveIn } from '../../adapters/saved-progress';
import {
  AnsweringLevelsApi,
  DeferredLevelsApi,
  flushPromises,
  levelsAnswer,
  type UnavailableData,
} from '../../adapters/levels-api-double';
import { valueOf } from '../../application/game-use-cases';
import type { LevelData } from '../../contracts/level-repository-contract';
import { RecordingLogger } from '../../application/recording-logger';
import { ManualClock } from '../../engine/manual-clock';
import { delivered } from '../../engine/value-receiver';
import { GameIdMother } from '../../mothers/game-id-mother';
import { LevelFileMother } from '../../mothers/level-file-mother';
import { ProgressMother } from '../../mothers/progress-mother';
import { TestingApi } from '../testing-api';
import { levelGameOver } from '../wiring/game-wiring';
import { listLevelsOver } from '../wiring/progress-wiring';
import { levelDefinitionOf } from '../../../../src/adapters/level-file-section';
import { fitLevelFile } from '../../variants/hexa-fit/fit-level-file';
import { fitLevels } from '../game/level-variants';
import { rowOf, type Row } from './level-rows';

// The text of the id of each listed level, in the order of the list.
const idsOf = (list: LevelList) => list.levels.map(({ levelId }) => delivered(levelId));

// The invented level files `fit-01`, `fit-02` and `fit-03` (issue #639). The figure of `fit-02`
// has 7 cells, and each other figure has 6.
const { invented } = LevelFileMother;
const bundledFiles = () => [invented('fit-01'), invented('fit-02'), invented('fit-03')];

// The answer of `call`. No call waits for the network (LVL-13, D27). So a call that still waits
// after all its local work fails here with this error, and not with a timeout of Jest.
function answeredAtOnce<T>(call: Promise<T>): Promise<T> {
  const waited = flushPromises().then((): never => {
    throw new RangeError('The call waits for the answer of the backend.');
  });
  return Promise.race([call, waited]);
}

// The Testing API of `ListLevels` and `StartGame` of Hexa Fit on the hexagon over backend levels
// (issue #495). The level repositories are real, and the transport of the backend is a stub. The
// bundled repository holds invented files, or no file (issue #639). The registered game of a start
// with no level id is the invented `fit-01`.
export class ListLevelsBackendTestingApi extends TestingApi<LevelList> {
  private readonly progress = new LocalProgressRepository(new InMemoryKeyValueStore());
  // Each case gives its levels. With none, the repository holds no level.
  private levels: LevelRepository = new BundledLevelRepository([]);
  private deferred: DeferredLevelsApi | undefined;
  private refusal: string[] | undefined;
  private startRefusal: string | undefined;
  private startFigure: number | undefined;
  private readonly logger = new RecordingLogger();

  // The bundled levels `fit-01` of the version `bundledVersion`, `fit-02` and `fit-03`, joined with
  // a backend that has answered a copy of `fit-01` of the version `backendVersion`. The copy holds
  // the figure of `fit-02` and the order 16.
  givenABackendCopyOfFit01(bundledVersion: number, backendVersion: number): this {
    return this.arrange(async () => {
      const [fit01, fit02, fit03] = bundledFiles();
      const backendCopy = { ...fit02, levelId: 'fit-01', order: 16, version: backendVersion };
      const backend = new ApiLevelRepository(new AnsweringLevelsApi([backendCopy]), this.logger);
      await backend.refresh();
      this.levels = new CombinedLevelRepository(
        new BundledLevelRepository([{ ...fit01, version: bundledVersion }, fit02, fit03]),
        backend,
      );
    });
  }

  // The bundled levels `fit-01` to `fit-03` joined with a backend that has answered `levels`.
  givenTheBundledFit01To03AndTheBackendLevels(levels: readonly LevelData[]): this {
    return this.arrange(async () => {
      const backend = new ApiLevelRepository(new AnsweringLevelsApi(levels), this.logger);
      await backend.refresh();
      this.levels = new CombinedLevelRepository(
        new BundledLevelRepository(bundledFiles()),
        backend,
      );
    });
  }

  // The backend alone, after one refresh that answers `levels` and `unavailable`.
  givenOnlyTheBackendLevels(
    levels: readonly LevelData[],
    unavailable: readonly UnavailableData[] = [],
  ): this {
    return this.arrange(async () => {
      const backend = new ApiLevelRepository(
        new AnsweringLevelsApi(levels, unavailable),
        this.logger,
      );
      await backend.refresh();
      this.levels = backend;
    });
  }

  // The backend alone, whose first refresh answers `levels`. A later request stays pending until
  // the test answers it.
  givenABackendWhoseFirstAnswerHolds(...levels: LevelData[]): this {
    const api = new DeferredLevelsApi();
    this.deferred = api;
    return this.arrange(async () => {
      const backend = new ApiLevelRepository(api, this.logger);
      this.levels = backend;
      const first = backend.refresh();
      api.answer(levelsAnswer(levels));
      await first;
    });
  }

  // The bundled levels `fit-01` to `fit-03` joined with a backend whose first request no caller
  // answers (LVL-13). As `levelRepositoryOf()` of the composition root does, the repository starts
  // that request when it is built.
  givenABackendThatDoesNotAnswer(): this {
    const api = new DeferredLevelsApi();
    this.deferred = api;
    return this.arrange(() => {
      const backend = new ApiLevelRepository(api, this.logger);
      void backend.refresh();
      this.levels = new CombinedLevelRepository(
        new BundledLevelRepository(bundledFiles()),
        backend,
      );
    });
  }

  // The player won each level of `levelIds` with one star.
  givenTheWonLevels(...levelIds: string[]): this {
    return this.arrange(() =>
      saveIn(this.progress, ProgressMother.won(GameIdMother.fit(), 1, ...levelIds)),
    );
  }

  // The player listed the levels before, so the next refresh is in flight.
  givenTheLevelsWereListed(): this {
    return this.arrange(async () => void valueOf(await this.list()));
  }

  // Answers the pending refresh with the body `body`.
  givenTheNextRefreshAnswers(body: unknown): this {
    return this.arrange(async () => {
      this.pendingApi().answer(body as LevelsDto);
      await flushPromises();
    });
  }

  // Rejects the pending refresh, as a request that gets no answer does.
  givenTheNextRefreshFails(): this {
    return this.arrange(async () => {
      this.pendingApi().fail(new ApiFailure(undefined, 'GET /v1/levels got no answer.'));
      await flushPromises();
    });
  }

  whenTheLevelsAreListed(): Promise<this> {
    return this.act(() => this.list());
  }

  // Asks to start the level `levelId` of Hexa Fit on the hexagon, whatever the answer.
  async whenAStartOfTheLevelIsAsked(levelId: string): Promise<this> {
    await this.arranged();
    const variant = fitLevels(new HexGeometry(), new ManualClock());
    const { startGame } = levelGameOver({
      gameId: GameIdMother.fit(),
      registered: variant.factoryOf(levelDefinitionOf(fitLevelFile())),
      levels: this.levels,
      levelVariant: variant,
      progress: this.progress,
    });
    const answer = await answeredAtOnce(startGame.execute({ levelId: LevelId.of(levelId) }));
    this.startRefusal = answer.ok ? undefined : answer.error.code;
    this.startFigure = answer.ok ? answer.value.freeSpaces.length : undefined;
    this.refusal = answer.ok ? undefined : [answer.error.code, answer.error.message];
    return this;
  }

  thenTheStartedFigureHasCells(count: number): this {
    expect(this.startFigure).toBe(count);
    return this;
  }

  thenTheStartFailsWith(code: string, message: string): this {
    expect(this.refusal).toEqual([code, message]);
    return this;
  }

  // The last start succeeded, whatever level it asked for.
  thenTheLevelStarts(): this {
    expect(this.startRefusal).toBeUndefined();
    return this;
  }

  // The last start failed with the code `code`.
  thenTheStartIsRefusedWith(code: string): this {
    expect(this.startRefusal).toBe(code);
    return this;
  }

  // The rows of the last list, each one as a reader of the answer reads a summary.
  thenTheRowsOfTheLastListAre(...rows: Row[]): this {
    expect(valueOf(this.result()).levels.map(rowOf)).toEqual(rows);
    return this;
  }

  // The backend received one request, and nobody has answered it.
  thenTheBackendHasOneUnansweredRequest(): this {
    const api = this.pendingApi();
    expect([api.calls(), api.pendingCount()]).toEqual([1, 1]);
    return this;
  }

  // The log holds one entry, and it is the entry of `useCase` with `outcome` and `code`.
  thenTheLogHoldsOnlyThe(useCase: string, outcome: string, code: string): this {
    const { entries } = this.logger;
    expect(entries.map((entry) => [entry.useCase, entry.outcome, entry.error?.code])).toEqual([
      [useCase, outcome, code],
    ]);
    return this;
  }

  thenNoLevelIsListed(): this {
    expect(idsOf(this.value())).toEqual([]);
    return this;
  }

  thenTheListedIdsAre(...ids: string[]): this {
    expect(idsOf(this.value())).toEqual(ids);
    return this;
  }

  thenTheUnavailableIdsAre(...ids: string[]): this {
    expect(this.value().unavailable.map((levelId) => delivered(levelId))).toEqual(ids);
    return this;
  }

  thenTheBackendWasAskedTimes(count: number): this {
    expect(this.pendingApi().calls()).toBe(count);
    return this;
  }

  private list(): Promise<Result<LevelList>> {
    return answeredAtOnce(
      listLevelsOver(this.levels, this.progress).execute({
        gameId: GameIdMother.fit(),
        figure: TopologyId.hex,
      }),
    );
  }

  private pendingApi(): DeferredLevelsApi {
    if (this.deferred === undefined) throw new RangeError('No deferred backend was given.');
    return this.deferred;
  }
}
