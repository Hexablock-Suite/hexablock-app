import { ApiDtoMapper } from '../../../../src/adapters/api/api-dto-mapper';
import { ApiProgressGateway } from '../../../../src/adapters/api/api-progress-gateway';
import type { ProgressDto, SyncProgressDto } from '../../../../src/adapters/api/progress-api';
import { LocalProgressRepository } from '../../../../src/adapters/local-progress-repository';
import { SessionManager } from '../../../../src/adapters/session-manager';
import { ProgressOwner } from '../../../../src/application/ports/progress-owner';
import type { Session } from '../../../../src/application/ports/session';
import type { GameProgress } from '../../../../src/domain/progress/game-progress';
import type { GameId } from '../../../../src/domain/shared/game-id';
import { InMemoryKeyValueStore } from '../../adapters/in-memory-key-value-store';
import { InMemorySecretStore } from '../../adapters/in-memory-secret-store';
import { saveIn } from '../../adapters/saved-progress';
import { valueOf } from '../../application/game-use-cases';
import { userIdOf } from '../../application/session-parts';
import { apiFailureOf } from '../../doubles/api-failure-of';
import { ProgressApiDouble } from '../../doubles/progress-api-double';
import { contentOf, recordContentOf } from '../../engine/progress-content';
import { delivered } from '../../engine/value-receiver';
import { GameIdMother } from '../../mothers/game-id-mother';
import { TestingApi } from '../testing-api';
import { syncProgressOver } from '../wiring/progress-wiring';

// The high score and the stars of each level of a progress, as plain values.
export interface ProgressValues {
  readonly highScore: number | undefined;
  readonly levels: readonly (readonly [string | undefined, number | undefined])[];
}

function valuesOf(progress: GameProgress): ProgressValues {
  const { highScore, levels } = contentOf(progress);
  return {
    highScore: highScore === undefined ? undefined : delivered(recordContentOf(highScore).score),
    levels: levels.map((record) => {
      const { levelId, stars } = recordContentOf(record);
      return [levelId && delivered(levelId), stars && delivered(stars)];
    }),
  };
}

// The Testing API of `SyncProgress` over the real `ApiProgressGateway` and `ApiDtoMapper`
// (issues #495, #496 and #581). The session and the progress live in the real `SessionManager` and
// `LocalProgressRepository` on stores in memory. Only the transport of the backend is a double.
export class SyncProgressBackendTestingApi extends TestingApi<void> {
  private readonly secrets = new InMemorySecretStore();
  private readonly sessions = new SessionManager(this.secrets);
  private readonly progress = new LocalProgressRepository(
    new InMemoryKeyValueStore(),
    this.sessions,
  );
  private readonly api = new ProgressApiDouble();
  private readonly sync = syncProgressOver({
    sessions: this.sessions,
    progress: this.progress,
    gateway: new ApiProgressGateway(this.api, new ApiDtoMapper()),
  });
  private account: ProgressOwner = ProgressOwner.anonymous;
  private readonly kept = new Map<GameId, GameProgress | undefined>();

  givenASignedInDevice(session: Session): this {
    this.account = ProgressOwner.of(userIdOf(session));
    return this.arrange(() => this.sessions.write(session));
  }

  // A session text as the secure storage of the device keeps it.
  givenTheKeptSessionText(text: string): this {
    return this.arrange(() => this.secrets.set('session', text));
  }

  givenTheProgressOfTheAccount(progress: GameProgress): this {
    return this.arrange(() => saveIn(this.progress, progress, this.account));
  }

  givenAProgressPlayedWithNoAccount(progress: GameProgress): this {
    return this.arrange(() => saveIn(this.progress, progress));
  }

  givenTheBackendKeeps(entry: ProgressDto): this {
    this.api.keep(entry);
    return this;
  }

  givenTheBackendAnswersTheGameId(gameId: string): this {
    this.api.answerTheGameId(gameId);
    return this;
  }

  givenTheProgressSynced(gameId: GameId): this {
    return this.arrange(async () => valueOf(await this.sync.execute({ gameId })));
  }

  // A call with the status `status`, or with no answer when there is no status.
  givenTheSyncCallFails(status: number | undefined): this {
    this.api.failWith(apiFailureOf(status));
    return this;
  }

  whenTheProgressSyncs(gameId: GameId = GameIdMother.fit()): Promise<this> {
    return this.act(() => this.sync.execute({ gameId }));
  }

  protected override async observe(): Promise<void> {
    for (const gameId of [GameIdMother.lines(), GameIdMother.fit()]) {
      this.kept.set(gameId, await this.progress.load(this.account, gameId));
    }
  }

  thenEverySyncSucceeds(): this {
    expect(this.results().map(({ ok }) => ok)).toEqual(this.results().map(() => true));
    return this;
  }

  thenTheBackendCallsAre(...calls: { token: string; body: SyncProgressDto }[]): this {
    expect(this.api.calls()).toEqual(calls);
    return this;
  }

  thenTheSentTokensAre(...tokens: string[]): this {
    expect(this.api.calls().map(({ token }) => token)).toEqual(tokens);
    return this;
  }

  thenNothingIsSent(): this {
    expect(this.api.calls()).toEqual([]);
    return this;
  }

  // Since #519 `LoadProgress` answers the high score only, so the test reads the repository.
  thenTheDeviceKeeps(gameId: GameId, values: ProgressValues): this {
    const kept = this.kept.get(gameId);
    expect(kept && valuesOf(kept)).toEqual(values);
    return this;
  }

  thenTheDeviceKeepsTheProgress(progress: GameProgress): this {
    const kept = this.kept.get(contentOf(progress).gameId);
    expect(kept && contentOf(kept)).toEqual(contentOf(progress));
    return this;
  }

  // Neither the message nor the cause of the failure holds `text`.
  thenTheFailureShowsNoPartOf(text: string): this {
    const error = this.error();
    expect(`${error.message} ${String(error.cause)}`).not.toContain(text);
    return this;
  }
}
