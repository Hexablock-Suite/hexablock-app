import { LocalProgressRepository } from '../../../../src/adapters/local-progress-repository';
import { SessionManager } from '../../../../src/adapters/session-manager';
import type { SignedIn } from '../../../../src/application/account/signed-in';
import {
  AccountFailure,
  type AccountFailureCode,
} from '../../../../src/application/ports/account-gateway';
import {
  SyncFailure,
  type SyncFailureCode,
} from '../../../../src/application/ports/progress-gateway';
import type { Session } from '../../../../src/application/ports/session';
import type { Result } from '../../../../src/application/result';
import { HighScoreProgress } from '../../../../src/domain/progress/high-score-progress';
import type { GameId } from '../../../../src/domain/shared/game-id';
import { InMemoryKeyValueStore } from '../../adapters/in-memory-key-value-store';
import { valueOf } from '../../application/game-use-cases';
import { AccountGatewayDouble } from '../../doubles/account-gateway-double';
import { ProgressGatewayDouble } from '../../doubles/progress-gateway-double';
import { SecretStoreDouble } from '../../doubles/secret-store-double';
import { GameIdMother } from '../../mothers/game-id-mother';
import { ProgressMother } from '../../mothers/progress-mother';
import { SessionMother } from '../../mothers/session-mother';
import { TestingApi } from '../testing-api';
import { accountUseCasesOver, type AccountAction } from '../wiring/account-wiring';
import { adoptionOver, saveProgressOver, wrappedSyncProgressOver } from '../wiring/progress-wiring';

// The games that the root of these cases registers.
const GAMES = [GameIdMother.lines(), GameIdMother.merge()];

// The Testing API of `Login` and `Register` and of the sync after a sign-in (issues #518 and
// #495). It builds them as the composition root does: `SyncProgress` has its `SessionAspect`, over
// the real local repository and the real session manager. Only the stores and the two gateways of
// the backend are doubles.
export class SignInSyncTestingApi extends TestingApi<unknown> {
  private readonly secrets = new SecretStoreDouble();
  private readonly sessions = new SessionManager(this.secrets);
  private readonly progress = new LocalProgressRepository(
    new InMemoryKeyValueStore(),
    this.sessions,
  );
  private readonly accounts = new AccountGatewayDouble();
  private readonly backend = new ProgressGatewayDouble();
  private readonly useCases = accountUseCasesOver(
    this.accounts,
    this.sessions,
    adoptionOver(this.progress, GAMES),
    {
      syncProgress: wrappedSyncProgressOver({
        sessions: this.sessions,
        progress: this.progress,
        gateway: this.backend,
      }),
      gameIds: GAMES,
    },
  );
  private signedIn: SignedIn | undefined;
  private kept: Session | undefined;

  // A score of each game of the root, saved while no player is signed in.
  givenAScoreOfEachGamePlayedWithNoAccount(score: number): this {
    return this.arrange(async () => {
      for (const gameId of GAMES) await this.save(gameId, score);
    });
  }

  givenAKeptSession(session: Session): this {
    return this.arrange(() => this.sessions.write(session));
  }

  givenTheAccountBackendRefuses(code: AccountFailureCode): this {
    this.accounts.failWith(new AccountFailure(code, 'POST /v1/auth/login answered 401.'));
    return this;
  }

  givenTheSyncBackendFails(code: SyncFailureCode): this {
    this.backend.failWith(new SyncFailure(code, 'POST /v1/progress failed.'));
    return this;
  }

  givenThePlayerLoggedIn(): this {
    return this.arrange(async () => void valueOf(await this.signIn('Login')));
  }

  givenThePlayerSignedUp(): this {
    return this.arrange(async () => void valueOf(await this.signIn('Register')));
  }

  // The secure storage refuses each later write, so no one can clear a token.
  givenASecureStorageThatRefusesWrites(): this {
    return this.arrange(() => this.secrets.failWrites());
  }

  whenThePlayerLogsIn(): Promise<this> {
    return this.act(() => this.signIn('Login'));
  }

  whenThePlayerSignsUp(): Promise<this> {
    return this.act(() => this.signIn('Register'));
  }

  // Runs the pending sync of the last sign-in.
  whenThePendingSyncRuns(): Promise<this> {
    return this.act(() => this.signedIn!.sync());
  }

  protected override async observe(): Promise<void> {
    this.kept = await this.sessions.read();
  }

  thenItGivesTheSession(session: Session): this {
    expect(this.signedIn?.session).toBe(session);
    return this;
  }

  thenNothingIsSent(): this {
    expect(this.backend.sentGames()).toEqual([]);
    return this;
  }

  thenTheSentGamesAre(...gameIds: GameId[]): this {
    expect(this.backend.sentGames()).toEqual(gameIds);
    return this;
  }

  thenTheKeptSessionIs(session: Session): this {
    expect(this.kept).toEqual(session);
    return this;
  }

  private async signIn(action: AccountAction): Promise<Result<SignedIn>> {
    const result = await this.useCases[action].execute(SessionMother.credentials());
    if (result.ok) this.signedIn = result.value;
    return result;
  }

  private async save(gameId: GameId, score: number): Promise<void> {
    const useCase = saveProgressOver(this.progress, new HighScoreProgress(), gameId);
    valueOf(await useCase.execute(ProgressMother.endlessResult(gameId, score)));
  }
}
