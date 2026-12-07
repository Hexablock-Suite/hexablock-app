import { LocalProgressRepository } from '../../../../src/adapters/local-progress-repository';
import type { Session } from '../../../../src/application/ports/session';
import type { Result } from '../../../../src/application/result';
import type {
  IProgressModel,
  ProgressRecord,
} from '../../../../src/domain/progress/progress-model';
import type { GameId } from '../../../../src/domain/shared/game-id';
import { HeldProgressGateway } from '../../doubles/held-progress-gateway';
import { KeyValueStoreDouble, progressKeyOf } from '../../doubles/key-value-store-double';
import { SessionStoreDouble } from '../../doubles/session-store-double';
import type { GameProgress } from '../../../../src/domain/progress/game-progress';
import { GameIdMother } from '../../mothers/game-id-mother';
import { ProgressMother } from '../../mothers/progress-mother';
import { TestingApi } from '../testing-api';
import { saveProgressOver, syncProgressOver } from '../wiring/progress-wiring';
import type { SavedProgress } from '../../../../src/application/progress/save-progress';

// A progress model that records `record` for each result, as the model of a variant does.
// A record of Hexa Lines is a high score, and a record of Hexa Fit is a level result.
const modelOf = (record: ProgressRecord): IProgressModel => ({
  record: (_result, progress) =>
    record.isOfGame(GameIdMother.lines())
      ? progress.recordScore(record)
      : progress.recordLevel(record),
});

// The Testing API of `SyncProgress` over the real `LocalProgressRepository` on a store in memory
// (issues #46 and #495). The backend holds each request until the Testing API releases it.
export class SyncProgressOwnerTestingApi extends TestingApi<void> {
  private readonly sessions = new SessionStoreDouble();
  private readonly store = new KeyValueStoreDouble();
  private readonly progress = new LocalProgressRepository(this.store, this.sessions);
  private readonly backend = new HeldProgressGateway();
  private readonly sync = syncProgressOver({
    sessions: this.sessions,
    progress: this.progress,
    gateway: this.backend,
  });
  private save: Result<SavedProgress> | undefined;

  givenASignedInPlayer(session: Session): this {
    this.sessions.keep(session);
    return this;
  }

  // The session store answers `reads` reads and then locks, as a secure storage can during a request.
  givenASessionStoreThatLocksAfter(reads: number): this {
    this.sessions.failReadsAfter(reads);
    return this;
  }

  // The saved JSON of the progress of `gameId` of the account of `session`.
  givenTheSavedProgress(session: Session, gameId: GameId, json: unknown): this {
    return this.arrange(() => this.store.set(progressKeyOf(gameId, session), JSON.stringify(json)));
  }

  givenTheBackendAnswers(progress: GameProgress): this {
    this.backend.answerWith(progress);
    return this;
  }

  // The match saves `record` while the sync request of its game waits.
  whenAResultIsSavedDuringTheSync(gameId: GameId, record: ProgressRecord): Promise<this> {
    return this.duringTheSync(gameId, async () => {
      this.save = await saveProgressOver(this.progress, modelOf(record), gameId).execute(
        ProgressMother.endlessResult(gameId, 0),
      );
    });
  }

  whenThePlayerChangesDuringTheSync(gameId: GameId, session: Session): Promise<this> {
    return this.duringTheSync(gameId, () => this.sessions.write(session));
  }

  // The backend answers as soon as the request starts. A sync that ends with no request also ends.
  whenTheSyncRuns(gameId: GameId): Promise<this> {
    return this.act(async () => {
      const sync = this.sync.execute({ gameId });
      await Promise.race([this.backend.started, sync]);
      this.backend.release();
      return sync;
    });
  }

  thenTheSaveSucceeds(): this {
    expect(this.save?.ok).toBe(true);
    return this;
  }

  thenTheSavedProgressIs(session: Session, gameId: GameId, json: unknown): this {
    const text = this.store.saved(progressKeyOf(gameId, session));
    expect(text === undefined ? undefined : JSON.parse(text)).toEqual(json);
    return this;
  }

  thenTheAccountHasNoSavedProgress(session: Session, gameId: GameId): this {
    expect(this.store.saved(progressKeyOf(gameId, session))).toBeUndefined();
    return this;
  }

  thenNoProgressWithNoAccountIsSaved(gameId: GameId): this {
    expect(this.store.saved(progressKeyOf(gameId))).toBeUndefined();
    return this;
  }

  // Starts the sync, runs `during` while its request waits, and then releases the request.
  private duringTheSync(gameId: GameId, during: () => Promise<void>): Promise<this> {
    return this.act(async () => {
      const sync = this.sync.execute({ gameId });
      await this.backend.started;
      await during();
      this.backend.release();
      return sync;
    });
  }
}
