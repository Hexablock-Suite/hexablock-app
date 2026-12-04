import { ApiAccountGateway } from '../../../../src/adapters/api/api-account-gateway';
import { ApiDtoMapper } from '../../../../src/adapters/api/api-dto-mapper';
import { LocalProgressRepository } from '../../../../src/adapters/local-progress-repository';
import { SessionManager } from '../../../../src/adapters/session-manager';
import { ProgressOwner } from '../../../../src/application/ports/progress-owner';
import { SyncFailure } from '../../../../src/application/ports/progress-gateway';
import type { Session } from '../../../../src/application/ports/session';
import { FailureCode } from '../../../../src/application/result';
import { HighScoreProgress } from '../../../../src/domain/progress/high-score-progress';
import { InMemoryKeyValueStore } from '../../adapters/in-memory-key-value-store';
import { valueOf } from '../../application/game-use-cases';
import { userIdOfOwner } from '../../application/session-parts';
import { AccountApiDouble } from '../../doubles/account-api-double';
import { ProgressGatewayDouble } from '../../doubles/progress-gateway-double';
import { SecretStoreDouble } from '../../doubles/secret-store-double';
import { delivered } from '../../engine/value-receiver';
import { GameIdMother } from '../../mothers/game-id-mother';
import { ProgressMother } from '../../mothers/progress-mother';
import { SessionMother } from '../../mothers/session-mother';
import { TestingApi } from '../testing-api';
import { accountStateUseCasesOver, accountUseCasesOver } from '../wiring/account-wiring';
import {
  loadProgressOver,
  saveProgressOver,
  wrappedSyncProgressOver,
} from '../wiring/progress-wiring';

// A game with no levels, so `LoadProgress` answers its high score.
const GAME = GameIdMother.lines();

// What the device holds after the last `when...` call.
interface Kept {
  readonly session: Session | undefined;
  readonly owner: ProgressOwner;
}

// The Testing API of the account state and of the sign-out (issue #462). It runs `LoadAccount`,
// `SignOut`, `Login` and the use cases of the progress over the real `ApiAccountGateway`,
// `SessionManager` and `LocalProgressRepository`. Only the stores and the transports of the
// backend are doubles.
export class SignOutTestingApi extends TestingApi<unknown> {
  private readonly secrets = new SecretStoreDouble();
  private readonly sessions = new SessionManager(this.secrets);
  private readonly progress = new LocalProgressRepository(
    new InMemoryKeyValueStore(),
    this.sessions,
  );
  private readonly backend = new ProgressGatewayDouble();
  private readonly account = accountStateUseCasesOver(this.sessions);
  private readonly login = accountUseCasesOver(
    new ApiAccountGateway(new AccountApiDouble(), new ApiDtoMapper()),
    this.sessions,
  ).Login;
  private state: Session | undefined;
  private kept: Kept | undefined;
  private highScores: { account?: number; anonymous?: number } = {};

  // The player signs in as Ada and types the name `username`.
  givenAPlayerWhoSignedInAs(username: string): this {
    return this.arrange(async () => {
      valueOf(await this.login.execute({ ...SessionMother.credentials(), username }));
    });
  }

  givenAKeptSession(session: Session): this {
    return this.arrange(() => this.sessions.write(session));
  }

  // The text that the device keeps as its session.
  givenTheDeviceKeepsTheSessionText(text: string): this {
    return this.arrange(() => this.secrets.set('session', text));
  }

  givenASavedScore(score: number): this {
    return this.arrange(() => this.save(score));
  }

  givenTheBackendRefusesTheToken(): this {
    this.backend.failWith(
      new SyncFailure(FailureCode.sessionExpired, 'POST /v1/progress answered 401.'),
    );
    return this;
  }

  givenASecureStorageThatRefusesRemovals(): this {
    return this.arrange(() => this.secrets.failRemovals());
  }

  whenTheAccountStateIsRead(): Promise<this> {
    return this.act(async () => {
      const result = await this.account.loadAccount.execute();
      if (result.ok) this.state = result.value;
      return result;
    });
  }

  whenThePlayerSignsOut(): Promise<this> {
    return this.act(() => this.signingOut());
  }

  whenThePlayerLogsIn(): Promise<this> {
    return this.act(() => this.login.execute(SessionMother.credentials()));
  }

  whenAResultIsSaved(score: number): Promise<this> {
    return this.act(async () => {
      await this.save(score);
      return this.result();
    });
  }

  whenTheProgressSyncs(): Promise<this> {
    return this.act(() => this.sync().execute({ gameId: GAME }));
  }

  // The player signs out after the clear of a refused token read the kept record, and before it
  // writes it. The answer is the one of the sign-out.
  whenThePlayerSignsOutWhileTheRefusedTokenIsCleared(): Promise<this> {
    return this.act(async () => {
      let signedOut: ReturnType<SignOutTestingApi['signingOut']> | undefined;
      this.secrets.beforeNextWrite(() => (signedOut = this.signingOut()));
      await this.sync().execute({ gameId: GAME });
      if (signedOut === undefined) throw new RangeError('No write of the clear ran.');
      return signedOut;
    });
  }

  // The high score that the player of the device sees now.
  async whenTheHighScoreIsLoaded(): Promise<this> {
    await this.arranged();
    this.highScores.account = await this.shownHighScore();
    return this;
  }

  // A kept record that cannot be read leaves nothing to observe.
  protected override async observe(): Promise<void> {
    this.kept = await this.sessions.read().then(
      async (session) => ({ session, owner: await this.progress.owner() }),
      () => undefined,
    );
  }

  thenTheSignedInNameIs(username: string | undefined): this {
    expect(this.state).toBeDefined();
    let shown: string | undefined;
    this.state!.deliverTo({ receive: (_token, _userId, name) => (shown = name) });
    expect(shown).toBe(username);
    return this;
  }

  thenNoPlayerIsSignedIn(): this {
    expect(this.state).toBeUndefined();
    return this;
  }

  thenNoSessionIsKept(): this {
    expect(this.kept!.session).toBeUndefined();
    return this;
  }

  thenASessionIsKept(): this {
    expect(this.kept!.session).toBeDefined();
    return this;
  }

  thenTheOwnerIsAnonymous(): this {
    expect(userIdOfOwner(this.kept!.owner)).toBeUndefined();
    return this;
  }

  thenTheOwnerIs(userId: string): this {
    expect(userIdOfOwner(this.kept!.owner)).toBe(userId);
    return this;
  }

  // The stored high score of the account `userId` and of the progress played with no account.
  async thenTheStoredHighScoresAre(
    userId: string,
    expected: { account?: number; anonymous?: number },
  ): Promise<this> {
    expect({
      account: await this.storedHighScore(ProgressOwner.of(userId)),
      anonymous: await this.storedHighScore(ProgressOwner.anonymous),
    }).toEqual(expected);
    return this;
  }

  thenTheShownHighScoreIs(score: number): this {
    expect(this.highScores.account).toBe(score);
    return this;
  }

  private signingOut() {
    return this.account.signOut.execute();
  }

  private sync() {
    return wrappedSyncProgressOver({
      sessions: this.sessions,
      progress: this.progress,
      gateway: this.backend,
    });
  }

  private async save(score: number): Promise<void> {
    const useCase = saveProgressOver(this.progress, new HighScoreProgress(), GAME);
    valueOf(await useCase.execute(ProgressMother.endlessResult(GAME, score)));
  }

  private async shownHighScore(): Promise<number | undefined> {
    const summary = valueOf(await loadProgressOver(this.progress).execute({ gameId: GAME }));
    return summary?.highScore === undefined ? undefined : delivered(summary.highScore);
  }

  private async storedHighScore(owner: ProgressOwner): Promise<number | undefined> {
    const score = (await this.progress.load(owner, GAME))?.bestScore();
    return score === undefined ? undefined : delivered(score);
  }
}
