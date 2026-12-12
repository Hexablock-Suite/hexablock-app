import { LocalProgressRepository } from '../../../../src/adapters/local-progress-repository';
import { SessionManager } from '../../../../src/adapters/session-manager';
import type { SignedIn } from '../../../../src/application/account/signed-in';
import type { Session } from '../../../../src/application/ports/session';
import { Result } from '../../../../src/application/result';
import { LoadProgress } from '../../../../src/application/progress/load-progress';
import { SyncProgress } from '../../../../src/application/progress/sync-progress';
import { HighScoreProgress } from '../../../../src/domain/progress/high-score-progress';
import type { GameId } from '../../../../src/domain/shared/game-id';
import { Score } from '../../../../src/domain/shared/score';
import { valueOf } from '../../application/game-use-cases';
import { RecordingLogger } from '../../application/recording-logger';
import { AccountGatewayDouble } from '../../doubles/account-gateway-double';
import { KeyValueStoreDouble, progressKeyOf } from '../../doubles/key-value-store-double';
import { ProgressGatewayDouble } from '../../doubles/progress-gateway-double';
import { SecretStoreDouble } from '../../doubles/secret-store-double';
import { GameIdMother } from '../../mothers/game-id-mother';
import { ProgressMother } from '../../mothers/progress-mother';
import { SessionMother } from '../../mothers/session-mother';
import { TestingApi } from '../testing-api';
import { accountUseCasesOver } from '../wiring/account-wiring';
import {
  adoptionOver,
  loadProgressOver,
  saveProgressOver,
  syncProgressOver,
  wrappedSyncProgressOver,
} from '../wiring/progress-wiring';

// The Testing API of the progress that the device stores but cannot read (issue #474, MRG-06).
// `LoadProgress`, `SaveProgress`, `Login` and `SyncProgress` run over the real
// `LocalProgressRepository` and the real `SessionManager`, on stores in memory. A recording
// logger replaces the console, and the backend gateways are doubles.
export class UnreadableProgressTestingApi extends TestingApi<unknown> {
  private readonly store = new KeyValueStoreDouble();
  private readonly sessions = new SessionManager(new SecretStoreDouble());
  private readonly logger = new RecordingLogger();
  private readonly progress = new LocalProgressRepository(this.store, this.sessions, this.logger);
  private readonly backend = new ProgressGatewayDouble();
  private readonly loadProgress: LoadProgress = loadProgressOver(this.progress);
  private readonly sync: SyncProgress = syncProgressOver({
    sessions: this.sessions,
    progress: this.progress,
    gateway: this.backend,
  });
  private readonly adoption = adoptionOver(this.progress, [GameIdMother.lines()]);
  private readonly accounts = accountUseCasesOver(
    new AccountGatewayDouble(),
    this.sessions,
    this.adoption,
    {
      syncProgress: wrappedSyncProgressOver({
        sessions: this.sessions,
        progress: this.progress,
        gateway: this.backend,
      }),
      gameIds: [GameIdMother.lines()],
    },
  );
  private signedIn: SignedIn | undefined;

  givenASignedInPlayer(session: Session): this {
    return this.arrange(() => this.sessions.write(session));
  }

  // The app starts: `AnonymousAdoption` runs its app start operation, as the root provider does (#565).
  givenTheAppHasStarted(): this {
    return this.arrange(async () => {
      valueOf(await this.adoption.atAppStart());
    });
  }

  // The text that the device stores as the progress of `gameId`: of the account of `session`, or
  // with no `session`, of the player with no account.
  givenTheStoredText(gameId: GameId, text: string, session?: Session): this {
    return this.arrange(() => this.store.set(progressKeyOf(gameId, session), text));
  }

  // The text that an earlier broken record left apart for `gameId`.
  givenTheTextSetAside(gameId: GameId, text: string): this {
    return this.arrange(() => this.store.set(setAsideKeyOf(gameId), text));
  }

  givenAStoreThatCannotBeRead(): this {
    return this.arrange(() => this.store.failReads());
  }

  givenAStoreThatRefusesWrites(): this {
    return this.arrange(() => this.store.failWrites());
  }

  whenTheProgressIsLoaded(gameId: GameId): Promise<this> {
    return this.act(() => this.loadProgress.execute({ gameId }));
  }

  whenAScoreIsSaved(gameId: GameId, score: number): Promise<this> {
    const save = saveProgressOver(this.progress, new HighScoreProgress(), gameId);
    return this.act(() => save.execute(ProgressMother.endlessResult(gameId, score)));
  }

  async whenThePlayerLogsIn(): Promise<this> {
    return this.act(async () => {
      const result = await this.accounts.Login.execute(SessionMother.credentials());
      if (result.ok) this.signedIn = result.value;
      return result;
    });
  }

  // Runs the pending sync of the last sign-in.
  whenThePendingSyncRuns(): Promise<this> {
    return this.act(() => this.signedIn!.sync());
  }

  whenTheProgressIsSynced(gameId: GameId): Promise<this> {
    return this.act(() => this.sync.execute({ gameId }));
  }

  thenTheAnswerIs(answer: Result<unknown>): this {
    expect(this.result()).toEqual(answer);
    return this;
  }

  thenTheValueIs(value: unknown): this {
    expect(valueOf(this.result())).toEqual(value);
    return this;
  }

  // The progress that `LoadProgress` gives after the action holds only this high score.
  async thenTheLoadedHighScoreIs(gameId: GameId, score: number): Promise<this> {
    expect(await this.loadProgress.execute({ gameId })).toEqual(
      Result.success({ highScore: Score.of(score) }),
    );
    return this;
  }

  thenTheSentGamesAre(...gameIds: GameId[]): this {
    expect(this.backend.sentGames()).toEqual(gameIds);
    return this;
  }

  // `undefined` says that the key holds no text.
  thenTheStoredTextIs(gameId: GameId, text: string | undefined, session?: Session): this {
    expect(this.store.saved(progressKeyOf(gameId, session))).toBe(text);
    return this;
  }

  thenTheTextSetAsideIs(gameId: GameId, text: string | undefined): this {
    expect(this.store.saved(setAsideKeyOf(gameId))).toBe(text);
    return this;
  }

  // The log holds one entry for each failure code of `codes`, in order, and each entry names the
  // repository as its use case.
  thenTheLogHasFailuresOf(...codes: string[]): this {
    expect(
      this.logger.entries.map(({ useCase, outcome, error }) => [useCase, outcome, error?.code]),
    ).toEqual(codes.map((code) => ['LocalProgressRepository', 'failure', code]));
    return this;
  }
}

// The key of the text that a broken record of `gameId` leaves apart.
function setAsideKeyOf(gameId: GameId): string {
  return progressKeyOf(gameId).replace('progress:', 'unreadable-progress:');
}
