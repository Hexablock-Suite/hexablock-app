import { ApiLevelRepository } from '../../../../src/adapters/api/api-level-repository';
import { ApiFailure } from '../../../../src/adapters/api/api-failure';
import type { LevelsDto } from '../../../../src/adapters/api/levels-api';
import { BundledLevelRepository } from '../../../../src/adapters/bundled-level-repository';
import { CombinedLevelRepository } from '../../../../src/adapters/combined-level-repository';
import fit01 from '../../../../src/adapters/levels/fit/fit-01.json';
import fit02 from '../../../../src/adapters/levels/fit/fit-02.json';
import fit03 from '../../../../src/adapters/levels/fit/fit-03.json';
import { LocalProgressRepository } from '../../../../src/adapters/local-progress-repository';
import type { LevelList } from '../../../../src/application/levels/level-summary';
import type { LevelRepository } from '../../../../src/application/ports/level-repository';
import { HexGeometry } from '../../../../src/domain/engine/geometry/hex-geometry';
import { LevelId } from '../../../../src/domain/progress/level-id';
import { TopologyId } from '../../../../src/domain/shared/topology-id';
import { InMemoryKeyValueStore } from '../../adapters/in-memory-key-value-store';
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
import { TestingApi } from '../testing-api';
import { levelGameOver } from '../wiring/game-wiring';
import { listLevelsOver } from '../wiring/progress-wiring';
import { levelDefinitionOf } from '../../../../src/adapters/level-file-section';
import { fitLevels } from '../game/level-variants';

// The text of the id of each listed level, in the order of the list.
const idsOf = (list: LevelList) => list.levels.map(({ levelId }) => delivered(levelId));

// The listed levels and the size of the figure of a started `fit-01`.
export interface ListedAndStarted {
  readonly listed: string[];
  readonly figure: number;
}

// The Testing API of `ListLevels` and `StartGame` of Hexa Fit on the hexagon over backend levels,
// with no saved progress (issue #495). The level repositories are real, and the transport of the
// backend is a stub.
export class ListLevelsBackendTestingApi extends TestingApi<LevelList> {
  private readonly progress = new LocalProgressRepository(new InMemoryKeyValueStore());
  private levels: LevelRepository = new BundledLevelRepository();
  private deferred: DeferredLevelsApi | undefined;
  private started: ListedAndStarted | undefined;
  private refusal: string[] | undefined;
  private readonly logger = new RecordingLogger();

  // The bundled files `fit-01` of the version `bundledVersion`, `fit-02` and `fit-03`, joined with
  // a backend that has answered a copy of `fit-01` of the version `backendVersion`. The copy holds
  // the figure of `fit-02` and the order 16.
  givenABackendCopyOfFit01(bundledVersion: number, backendVersion: number): this {
    return this.arrange(async () => {
      const backendCopy = { ...fit02, levelId: 'fit-01', order: 16, version: backendVersion };
      const backend = new ApiLevelRepository(new AnsweringLevelsApi([backendCopy]), this.logger);
      await backend.refresh();
      this.levels = new CombinedLevelRepository(
        new BundledLevelRepository([{ ...fit01, version: bundledVersion }, fit02, fit03]),
        backend,
      );
    });
  }

  // The bundled files `fit-01` to `fit-03` joined with a backend that has answered `levels`.
  givenTheBundledFit01To03AndTheBackendLevels(levels: readonly LevelData[]): this {
    return this.arrange(async () => {
      const backend = new ApiLevelRepository(new AnsweringLevelsApi(levels), this.logger);
      await backend.refresh();
      this.levels = new CombinedLevelRepository(
        new BundledLevelRepository([fit01, fit02, fit03]),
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
    return this.act(() =>
      listLevelsOver(this.levels, this.progress).execute({
        gameId: GameIdMother.fit(),
        figure: TopologyId.hex,
      }),
    );
  }

  // Lists the levels and then starts `fit-01`. Both must succeed.
  async whenTheLevelsAreListedAndFit01Starts(): Promise<this> {
    await this.whenTheLevelsAreListed();
    const variant = fitLevels(new HexGeometry(), new ManualClock());
    const { startGame } = levelGameOver({
      gameId: GameIdMother.fit(),
      registered: variant.factoryOf(levelDefinitionOf(fit01)),
      levels: this.levels,
      levelVariant: variant,
      progress: this.progress,
    });
    const listed = idsOf(this.value());
    const started = valueOf(await startGame.execute({ levelId: LevelId.of('fit-01') }));
    this.started = { listed, figure: started.freeSpaces.length };
    return this;
  }

  // Lists the levels and then asks to start `levelId`, whatever the answer.
  async whenTheLevelsAreListedAndAStartIsAsked(levelId: string): Promise<this> {
    await this.whenTheLevelsAreListed();
    const variant = fitLevels(new HexGeometry(), new ManualClock());
    const { startGame } = levelGameOver({
      gameId: GameIdMother.fit(),
      registered: variant.factoryOf(levelDefinitionOf(fit01)),
      levels: this.levels,
      levelVariant: variant,
      progress: this.progress,
    });
    const answer = await startGame.execute({ levelId: LevelId.of(levelId) });
    this.refusal = answer.ok ? undefined : [answer.error.code, answer.error.message];
    return this;
  }

  thenTheStartFailsWith(code: string, message: string): this {
    expect(this.refusal).toEqual([code, message]);
    return this;
  }

  thenTheListedAndStartedLevelsAre(expected: ListedAndStarted): this {
    expect(this.started).toEqual(expected);
    return this;
  }

  // The listed ids of every list, in call order. Each list must succeed.
  thenTheListedIdsOfEachListAre(...expected: string[][]): this {
    expect(this.results().map((result) => idsOf(valueOf(result)))).toEqual(expected);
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

  private pendingApi(): DeferredLevelsApi {
    if (this.deferred === undefined) throw new RangeError('No deferred backend was given.');
    return this.deferred;
  }
}
