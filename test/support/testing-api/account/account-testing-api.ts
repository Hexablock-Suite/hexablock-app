import { LocalProgressRepository } from '../../../../src/adapters/local-progress-repository';
import type { SignedIn } from '../../../../src/application/account/signed-in';
import {
  AccountFailure,
  type AccountFailureCode,
} from '../../../../src/application/ports/account-gateway';
import type { Credentials } from '../../../../src/application/ports/credentials';
import type { Session } from '../../../../src/application/ports/session';
import { ProgressOwner } from '../../../../src/application/ports/progress-owner';
import type { GameId } from '../../../../src/domain/shared/game-id';
import { Score } from '../../../../src/domain/shared/score';
import { FailureCode, type Result, UseCaseError } from '../../../../src/application/result';
import { AccountGatewayDouble } from '../../doubles/account-gateway-double';
import { KeyValueStoreDouble, progressKeyOf } from '../../doubles/key-value-store-double';
import { ProgressGatewayDouble } from '../../doubles/progress-gateway-double';
import { SessionStoreDouble } from '../../doubles/session-store-double';
import { saveIn } from '../../adapters/saved-progress';
import { valueOf } from '../../application/game-use-cases';
import { ProgressMother } from '../../mothers/progress-mother';
import { TestingApi } from '../testing-api';
import { accountUseCasesOver, type AccountAction } from '../wiring/account-wiring';
import { adoptionOver, syncProgressOver } from '../wiring/progress-wiring';

// The Testing API of `Login` and `Register` over doubles of the backend and of the session store
// (issues #45 and #495). The merge of the progress runs the real `LocalProgressRepository`.
export class AccountTestingApi extends TestingApi<SignedIn> {
  private readonly backend = new AccountGatewayDouble();
  private readonly sessions = new SessionStoreDouble();
  private readonly store = new KeyValueStoreDouble();
  private readonly progress = new LocalProgressRepository(this.store, this.sessions);
  private mergedGames: readonly GameId[] | undefined;
  private readonly accountScores = new Map<GameId, Score | undefined>();
  private readonly anonymousProgressExists = new Map<GameId, boolean>();
  private thrown: unknown;
  private laterSync: boolean | undefined;

  constructor(private readonly action: AccountAction = 'Login') {
    super();
  }

  givenTheBackendSignsIn(session: Session): this {
    this.backend.signInAs(session);
    return this;
  }

  givenTheBackendRefuses(code: AccountFailureCode): this {
    return this.throwing(new AccountFailure(code, 'POST /v1/auth/login answered 401.'));
  }

  givenTheGatewayThrows(message: string): this {
    return this.throwing(new Error(message));
  }

  givenASessionStoreThatCannotKeepASession(): this {
    this.sessions.failWrites();
    return this;
  }

  // The saved text of the progress of `gameId` that the player played with no account.
  givenASavedProgressWithNoAccount(gameId: GameId, text: string): this {
    return this.arrange(() => this.store.set(progressKeyOf(gameId), text));
  }

  givenAnonymousProgressWithHighScore(gameId: GameId, score: number): this {
    return this.arrange(() => saveIn(this.progress, ProgressMother.scored(score, gameId)));
  }

  // Each later write of the device storage rejects.
  givenAFullDisk(): this {
    return this.arrange(() => this.store.failWrites());
  }

  // Each later write of the progress of the account of `session` for `gameId` rejects (#473).
  givenAFullDiskForTheProgressOf(session: Session, gameId: GameId): this {
    return this.arrange(() => this.store.failWrites(undefined, progressKeyOf(gameId, session)));
  }

  // A sign-in that worked, with one merge that could not be saved (#473).
  givenASignInWithOneFailedMerge(credentials: Credentials): this {
    return this.arrange(async () => {
      expect(valueOf(await this.ask(credentials)).failedDeliveries).toHaveLength(1);
    });
  }

  // The writes of the device storage work again (#473).
  givenTheDiskWorksAgain(): this {
    return this.arrange(() => this.store.allowWrites());
  }

  // At sign-in, the progress with no account of each game of `gameIds` merges into the account.
  givenAMergeAtSignIn(...gameIds: GameId[]): this {
    this.mergedGames = gameIds;
    return this;
  }

  whenThePlayerAsks(credentials: Credentials): Promise<this> {
    return this.act(() => this.ask(credentials));
  }

  // The sync that follows a sign-in, as `SyncProgress` of the root runs it for `gameId` (#473).
  async whenTheNextSyncRuns(gameId: GameId): Promise<this> {
    await this.arranged();
    const sync = syncProgressOver({
      sessions: this.sessions,
      progress: this.progress,
      gateway: new ProgressGatewayDouble(),
    });
    this.laterSync = (await sync.execute({ gameId })).ok;
    return this;
  }

  thenTheNextSyncSucceeds(): this {
    expect(this.laterSync).toBe(true);
    return this;
  }

  // One `save-failed` error for each failed merge, and none when `count` is 0 (#473).
  thenTheFailedMergesAre(count: number): this {
    const failed = this.value().failedDeliveries;
    expect(failed ?? []).toHaveLength(count);
    for (const error of failed ?? []) {
      expect(error).toBeInstanceOf(UseCaseError);
      expect(error.code).toBe(FailureCode.saveFailed);
    }
    expect(failed === undefined || Object.isFrozen(failed)).toBe(true);
    return this;
  }

  thenItGivesTheSession(session: Session): this {
    expect(this.value().session).toBe(session);
    return this;
  }

  thenTheBackendCallsAre(...calls: string[]): this {
    expect(this.backend.calls()).toEqual(calls);
    return this;
  }

  thenTheWrittenSessionsAre(...sessions: Session[]): this {
    expect(this.sessions.written()).toEqual(sessions);
    return this;
  }

  thenTheCauseIsTheThrownValue(): this {
    expect(this.error().cause).toBe(this.thrown);
    return this;
  }

  thenTheSavedProgressOfTheAccountIs(session: Session, gameId: GameId, text: string): this {
    expect(this.store.saved(progressKeyOf(gameId, session))).toBe(text);
    return this;
  }

  thenTheAccountProgressHasHighScore(session: Session, gameId: GameId, score: number): this {
    expect(this.sessions.keptSession()?.equals(session)).toBe(true);
    expect(this.accountScores.get(gameId)?.equals(Score.of(score))).toBe(true);
    return this;
  }

  thenNoAnonymousProgressRemains(gameId: GameId): this {
    expect(this.anonymousProgressExists.get(gameId)).toBe(false);
    return this;
  }

  thenTheSavedProgressWithNoAccountIs(gameId: GameId, text: string | undefined): this {
    expect(this.store.saved(progressKeyOf(gameId))).toBe(text);
    return this;
  }

  protected override async observe(): Promise<void> {
    if (this.mergedGames === undefined) return;
    const userId = this.sessions.keptOwner();
    if (userId === undefined) return;
    const owner = ProgressOwner.of(userId);
    for (const gameId of this.mergedGames) {
      const progress = await this.progress.load(owner, gameId);
      this.accountScores.set(gameId, progress?.bestScore());
      const anonymousProgress = await this.progress.load(ProgressOwner.anonymous, gameId);
      this.anonymousProgressExists.set(gameId, anonymousProgress !== undefined);
    }
  }

  private ask(credentials: Credentials): Promise<Result<SignedIn>> {
    const adoption =
      this.mergedGames === undefined ? undefined : adoptionOver(this.progress, this.mergedGames);
    const useCase = accountUseCasesOver(this.backend, this.sessions, adoption)[this.action];
    return useCase.execute(credentials);
  }

  private throwing(thrown: unknown): this {
    this.thrown = thrown;
    this.backend.failWith(thrown);
    return this;
  }
}
