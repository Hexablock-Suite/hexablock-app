import { LocalProgressRepository } from '../../../../src/adapters/local-progress-repository';
import { SessionManager } from '../../../../src/adapters/session-manager';
import { ProgressOwner } from '../../../../src/application/ports/progress-owner';
import type { Session } from '../../../../src/application/ports/session';
import { HighScoreProgress } from '../../../../src/domain/progress/high-score-progress';
import type { GameId } from '../../../../src/domain/shared/game-id';
import { Score } from '../../../../src/domain/shared/score';
import { valueOf } from '../../application/game-use-cases';
import { AccountGatewayDouble } from '../../doubles/account-gateway-double';
import { KeyValueStoreDouble, progressKeyOf } from '../../doubles/key-value-store-double';
import { SecretStoreDouble } from '../../doubles/secret-store-double';
import { GameIdMother } from '../../mothers/game-id-mother';
import { ProgressMother } from '../../mothers/progress-mother';
import { SessionMother } from '../../mothers/session-mother';
import { userIdOf } from '../../application/session-parts';
import { TestingApi } from '../testing-api';
import { accountUseCasesOver } from '../wiring/account-wiring';
import { saveProgressOver } from '../wiring/progress-wiring';

const GAME = GameIdMother.lines();
// The key of the kept session in the secure storage, as `SessionManager` names it.
const SESSION_KEY = 'session';

// The Testing API of the owner that a sign-in leaves (issue #476, MRG-05). `Login` runs over the
// real `LocalProgressRepository` and the real `SessionManager`, on stores in memory. Only the
// stores and the account gateway are doubles. The device plays one game, Hexa Lines.
export class PreviousOwnerTestingApi extends TestingApi<unknown> {
  private readonly store = new KeyValueStoreDouble();
  private readonly secrets = new SecretStoreDouble();
  private readonly sessions = new SessionManager(this.secrets);
  private readonly progress = new LocalProgressRepository(this.store, this.sessions);
  private readonly accounts = accountUseCasesOver(new AccountGatewayDouble(), this.sessions, {
    anonymous: this.progress,
    gameIds: [GAME],
  });
  private kept: Session | undefined;
  private readonly scores = new Map<Session, Score | undefined>();

  // A score saved while no player is signed in.
  givenAScoreWithNoAccount(score: number): this {
    return this.arrange(() => this.save(score));
  }

  // The account of `session` has the score `score`, then the player signs out. Only the progress stays.
  givenAnAccountWithScore(session: Session, score: number): this {
    return this.arrange(async () => {
      await this.sessions.write(session);
      await this.save(score);
      await this.sessions.signOut();
    });
  }

  givenAKeptSession(session: Session): this {
    return this.arrange(() => this.sessions.write(session));
  }

  // The session as the version 1 of #45 stored it: a token and a user id, and no username.
  givenAVersionOneSessionOf(session: Session): this {
    return this.arrange(() =>
      this.secrets.set(
        SESSION_KEY,
        JSON.stringify({ version: 1, userId: userIdOf(session), token: 'token-of-the-old-device' }),
      ),
    );
  }

  givenAStoreThatRefusesWrites(): this {
    return this.arrange(() => this.store.failWrites());
  }

  // The next read of the secure storage fails, and a later read can work.
  givenASecureStorageThatRefusesTheNextRead(): this {
    return this.arrange(() => this.secrets.refuseNextRead());
  }

  // The secure storage keeps a session text that is not JSON, so no read can parse it.
  givenAKeptSessionThatCannotBeParsed(): this {
    return this.arrange(() => this.secrets.set(SESSION_KEY, 'not a session'));
  }

  async whenThePlayerLogsIn(): Promise<this> {
    return this.act(() => this.accounts.Login.execute(SessionMother.credentials()));
  }

  protected override async observe(): Promise<void> {
    this.kept = await this.sessions.read();
    for (const session of [SessionMother.ada(), SessionMother.grace()]) {
      // A load of an empty key would adopt the anonymous progress, so only a key with a record loads.
      const stored = this.store.saved(progressKeyOf(GAME, session));
      const owner = ProgressOwner.of(userIdOf(session));
      this.scores.set(
        session,
        stored === undefined ? undefined : (await this.progress.load(owner, GAME))?.bestScore(),
      );
    }
  }

  thenTheKeptSessionIs(session: Session | undefined): this {
    expect(this.kept).toEqual(session);
    return this;
  }

  // `undefined` says that the account holds no progress of the game.
  thenTheScoreOfTheAccountIs(session: Session, score: number | undefined): this {
    expect(this.scores.get(session)).toEqual(score === undefined ? undefined : Score.of(score));
    return this;
  }

  thenTheAnonymousProgressIs(kept: boolean): this {
    expect(this.store.saved(progressKeyOf(GAME)) !== undefined).toBe(kept);
    return this;
  }

  private async save(score: number): Promise<void> {
    const useCase = saveProgressOver(this.progress, new HighScoreProgress(), GAME as GameId);
    valueOf(await useCase.execute(ProgressMother.endlessResult(GAME, score)));
  }
}
