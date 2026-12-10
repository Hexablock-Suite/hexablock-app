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
import { GameProgress } from '../../../../src/domain/progress/game-progress';
import { LevelId } from '../../../../src/domain/progress/level-id';
import { ProgressRecord } from '../../../../src/domain/progress/progress-model';
import { Score } from '../../../../src/domain/shared/score';
import { Stars } from '../../../../src/domain/progress/stars';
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
import { TestingApi } from '../testing-api';
import { levelGameOver } from '../wiring/game-wiring';
import { listLevelsOver } from '../wiring/progress-wiring';
import { levelDefinitionOf } from '../../../../src/adapters/level-file-section';
import { fitLevels } from '../game/level-variants';
import { rowOf, type Row } from './level-rows';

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
  private startRefusal: string | undefined;
  private hexFitIds: string[] = [];
  private readonly logger = new RecordingLogger();

  // A subclass reads stored data after a `when...` call. This one reads the full bundled catalog
  // of Hexa Fit on the hexagon, which no call of this file changes.
  protected override async observe(): Promise<void> {
    this.hexFitIds = await bundledHexFitIds();
  }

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

  // The full bundled catalog joined with a backend whose first request no caller has answered
  // yet (LVL-13). As `levelRepositoryOf()` of the composition root does, the repository starts
  // its first refresh when it is built, and no use case waits for it. The case of the pending
  // backend answers that request at its own point, after the first list has run.
  givenTheBundledCatalogWhoseBackendAnswerStaysPending(): this {
    const api = new DeferredLevelsApi();
    this.deferred = api;
    return this.arrange(() => {
      const backend = new ApiLevelRepository(api, this.logger);
      void backend.refresh();
      this.levels = new CombinedLevelRepository(new BundledLevelRepository(), backend);
    });
  }

  // Answers the request that a case of this file leaves pending, so no request hangs after it.
  // A case that already answered the one pending request answers nothing.
  async settleThePendingAnswer(): Promise<void> {
    if (this.pendingApi().pendingCount() > 0) this.pendingApi().answer(levelsAnswer([]));
    await flushPromises();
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

  // Lists the levels of Hexa Fit on the hexagon, while the answer of the backend stays pending.
  whenTheLevelsAreListedWhileTheBackendKeepsItsAnswer(): Promise<this> {
    return this.act(() =>
      listLevelsOver(this.levels, this.progress).execute({
        gameId: GameIdMother.fit(),
        figure: TopologyId.hex,
      }),
    );
  }

  // Lists the levels of Hexa Fit on the hexagon while the request of the backend stays pending,
  // and gives that request its answer only at the quiescence of the local work of the call:
  // the call starts under the fake timers of Jest, `runAllTimersAsync()` drains every local
  // turn that the scheduler can run, however many chained ones the call defers, in virtual
  // time, and one microtask yield lets the whole promise queue of the call settle. At that
  // checkpoint the test holds the request of the backend pending, and a call that is still
  // pending waits for something outside the local scheduler, which here is only the answer of
  // the transport (LVL-13, D27): it fails with the error of the checkpoint, never with a
  // timeout of Jest. A call whose local work is deferred to a later turn is drained first and
  // never fails: the repository schedules no timer today, and `flushPromises()` keeps the
  // `setImmediate` that it captured when its module loaded, so a timer captured before the
  // fake timers are installed would be outside this quiescence.
  whenTheLevelsAreListedBeforeTheAnswerArrives(): Promise<this> {
    return this.act(async () => {
      jest.useFakeTimers();
      let ended = false;
      try {
        const running = listLevelsOver(this.levels, this.progress).execute({
          gameId: GameIdMother.fit(),
          figure: TopologyId.hex,
        });
        void running.then(
          () => {
            ended = true;
          },
          () => {
            ended = true;
          },
        );
        await jest.runAllTimersAsync();
        await Promise.resolve();
        expect([this.pendingApi().calls(), this.pendingApi().pendingCount()]).toEqual([1, 1]);
        if (!ended) {
          throw new RangeError('The call of the use cases waited for the answer of the backend.');
        }
        this.pendingApi().answer(levelsAnswer([]));
        await flushPromises();
        return running;
      } finally {
        jest.useRealTimers();
      }
    });
  }

  // Asks to start the level `levelId` of Hexa Fit on the hexagon, whatever the answer, without
  // listing again. The call runs while the later request of the backend stays pending (LVL-13).
  async whenAStartOfTheLevelIsAsked(levelId: string): Promise<this> {
    await this.arranged();
    const variant = fitLevels(new HexGeometry(), new ManualClock());
    const { startGame } = levelGameOver({
      gameId: GameIdMother.fit(),
      registered: variant.factoryOf(levelDefinitionOf(fit01)),
      levels: this.levels,
      levelVariant: variant,
      progress: this.progress,
    });
    const answer = await startGame.execute({ levelId: LevelId.of(levelId) });
    this.startRefusal = answer.ok ? undefined : answer.error.code;
    return this;
  }

  // The player wins the level `levelId`: the local progress keeps a result of it, as a won play
  // does (S3-12). The next list of levels marks it completed and opens the level after it.
  whenAWonResultOfTheLevelIsSaved(levelId: string): this {
    return this.arrange(async () => {
      const won = GameProgress.start(GameIdMother.fit());
      won.recordLevel(
        ProgressRecord.of({
          gameId: GameIdMother.fit(),
          score: Score.of(0),
          levelId: LevelId.of(levelId),
          stars: Stars.of(1),
        }),
      );
      await saveIn(this.progress, won);
    });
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

  // The rows of the last list are `first` and then every later bundled level of the hexagon,
  // locked, as the id of each one says.
  thenTheRowsBeforeTheLockedLaterLevelsAre(...first: Row[]): this {
    expect(valueOf(this.result()).levels.map(rowOf)).toEqual([
      ...first,
      ...this.hexFitIds.slice(first.length).map((level) => ({ level, status: 'locked' })),
    ]);
    return this;
  }

  // The rows of the last list, each one as a reader of the answer reads a summary.
  thenTheRowsOfTheLastListAre(...rows: Row[]): this {
    expect(valueOf(this.result()).levels.map(rowOf)).toEqual(rows);
    return this;
  }

  // The later calls of the case started one more request of the backend, and no caller has
  // answered it: the lists and the starts after the answer ran while it stayed pending
  // (LVL-13). The first request is the one the case itself answered.
  thenTheBackendHasOneUnansweredRequest(): this {
    const api = this.pendingApi();
    expect([api.calls(), api.pendingCount()]).toEqual([2, 1]);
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

// The text of the id of each bundled level of Hexa Fit on the hexagon, in the order of the
// bundled repository (#354). The case of the pending backend reads it for the rows after the
// ones it asserts and for the levels that it starts.
export async function bundledHexFitIds(): Promise<string[]> {
  const levels = await new BundledLevelRepository().list(GameIdMother.fit());
  return levels
    .filter((level) => level.isPlayedOn(TopologyId.hex))
    .map((level) => delivered(level.levelId()));
}
