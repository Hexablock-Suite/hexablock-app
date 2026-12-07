import { LocalProgressRepository } from '../../../../src/adapters/local-progress-repository';
import { SessionManager } from '../../../../src/adapters/session-manager';
import type { SessionNeed } from '../../../../src/application/aspects/session-aspect';
import { LeaderboardFailure } from '../../../../src/application/ports/leaderboard-gateway';
import { SyncFailure } from '../../../../src/application/ports/progress-gateway';
import { ProgressOwner } from '../../../../src/application/ports/progress-owner';
import type { Session } from '../../../../src/application/ports/session';
import { FailureCode } from '../../../../src/application/result';
import type { GameProgress } from '../../../../src/domain/progress/game-progress';
import { saveIn } from '../../adapters/saved-progress';
import { tokenOf, userIdOf } from '../../application/session-parts';
import { KeyValueStoreDouble } from '../../doubles/key-value-store-double';
import { LeaderboardGatewayDouble } from '../../doubles/leaderboard-gateway-double';
import { ProgressGatewayDouble } from '../../doubles/progress-gateway-double';
import { SecretStoreDouble } from '../../doubles/secret-store-double';
import { sameContent } from '../../engine/progress-content';
import { GameIdMother } from '../../mothers/game-id-mother';
import { LevelMother } from '../../mothers/level-mother';
import { TestingApi } from '../testing-api';
import { wrappedLeaderboardsOver } from '../wiring/leaderboard-wiring';
import { wrappedSyncProgressOver } from '../wiring/progress-wiring';

const REFUSED = 'GET answered 401.';
const NO_ANSWER = 'GET got no answer.';

// The Testing API of `SessionAspect` (issue #495). It runs the aspect around the use cases that the
// root wraps with it: the two leaderboards and `SyncProgress`, over the real local progress and the
// real `SessionManager` on a secure storage in memory.
export class SessionAspectTestingApi extends TestingApi {
  private readonly secrets = new SecretStoreDouble();
  private readonly sessions = new SessionManager(this.secrets);
  private readonly boards = new LeaderboardGatewayDouble();
  private readonly backend = new ProgressGatewayDouble();
  private readonly progress = new LocalProgressRepository(new KeyValueStoreDouble(), this.sessions);
  private anonymous: GameProgress | undefined;
  private keptAnonymous: GameProgress | undefined;
  private storedSession: Session | undefined;
  private storedOwner: string | undefined;

  givenNoSession(): this {
    return this;
  }

  givenASignedInPlayer(session: Session): this {
    return this.arrange(() => this.sessions.write(session));
  }

  givenTheLocalProgressOfThePlayer(session: Session, progress: GameProgress): this {
    return this.arrange(() => saveIn(this.progress, progress, session.owner()));
  }

  givenAProgressPlayedWithNoAccount(progress: GameProgress): this {
    this.anonymous = progress;
    return this.arrange(() => saveIn(this.progress, progress));
  }

  givenASessionStoreThatCannotBeRead(): this {
    return this.arrange(() => this.secrets.haveNoStorage());
  }

  // The first read of the session fails, and the next reads work.
  givenTheFirstReadOfTheSessionFails(): this {
    return this.arrange(() => this.secrets.refuseNextRead());
  }

  givenASessionStoreThatCannotForgetTheToken(): this {
    return this.arrange(() => this.secrets.failWrites());
  }

  // The session store holds no session when the aspect reads it. The player signs in before the
  // next read, which is the read of the use case.
  givenAPlayerSignsInAfterTheFirstRead(session: Session): this {
    return this.arrange(() => this.secrets.afterNextRead(() => this.sessions.write(session)));
  }

  givenTheBackendRefusesTheToken(): this {
    this.boards.failWith(new LeaderboardFailure(FailureCode.sessionExpired, REFUSED));
    this.backend.failWith(new SyncFailure(FailureCode.sessionExpired, REFUSED));
    return this;
  }

  // The request of the old session is slow: the player signs in again, and then the backend
  // refuses the old token.
  givenTheBackendRefusesTheTokenAfterThePlayerSignsInAgain(newer: Session): this {
    this.givenTheBackendRefusesTheToken();
    const signIn = () => this.sessions.write(newer);
    this.boards.meanwhile(signIn);
    this.backend.meanwhile(signIn);
    return this;
  }

  givenTheBackendGivesNoAnswer(): this {
    this.boards.failWith(new LeaderboardFailure(FailureCode.backendUnreachable, NO_ANSWER));
    this.backend.failWith(new SyncFailure(FailureCode.backendUnreachable, NO_ANSWER));
    return this;
  }

  whenTheGlobalBoardIsRead(): Promise<this> {
    return this.act(() =>
      wrappedLeaderboardsOver(this.sessions, this.boards).global.execute({
        gameId: GameIdMother.lines(),
      }),
    );
  }

  whenTheLevelBoardIsRead(): Promise<this> {
    return this.act(() =>
      wrappedLeaderboardsOver(this.sessions, this.boards).level.execute({
        gameId: GameIdMother.fit(),
        levelId: LevelMother.id('fit-01'),
      }),
    );
  }

  whenTheProgressSyncs(): Promise<this> {
    const sync = wrappedSyncProgressOver({
      sessions: this.sessions,
      progress: this.progress,
      gateway: this.backend,
    });
    return this.act(() => sync.execute({ gameId: GameIdMother.fit() }));
  }

  // A call of a use case whose aspect has the need `need`: a board requires a session,
  // and the sync does not.
  whenAUseCaseWithTheNeedRuns(need: SessionNeed): Promise<this> {
    return need === 'required' ? this.whenTheGlobalBoardIsRead() : this.whenTheProgressSyncs();
  }

  protected override async observe(): Promise<void> {
    await this.observeTheStoredSession();
    if (this.anonymous === undefined) return;
    this.keptAnonymous = await this.progress.load(ProgressOwner.anonymous, GameIdMother.fit());
  }

  // A store that cannot be read shows no session and no owner.
  private async observeTheStoredSession(): Promise<void> {
    try {
      this.storedSession = await this.sessions.read();
      this.storedOwner = await this.sessions.owner();
    } catch {
      this.storedSession = undefined;
      this.storedOwner = undefined;
    }
  }

  thenTheStoredSessionIs(session: Session): this {
    const stored = this.storedSession;
    expect(stored === undefined ? undefined : tokenOf(stored)).toBe(tokenOf(session));
    expect(stored === undefined ? undefined : userIdOf(stored)).toBe(userIdOf(session));
    return this;
  }

  thenNoTokenIsStored(): this {
    expect(this.storedSession).toBeUndefined();
    return this;
  }

  thenTheOwnerIsThePlayerOf(session: Session): this {
    expect(this.storedOwner).toBe(userIdOf(session));
    return this;
  }

  thenNoBoardWasAsked(): this {
    expect(this.boards.calls()).toEqual([]);
    return this;
  }

  thenTheBoardCallsAre(...calls: string[]): this {
    expect(this.boards.calls()).toEqual(calls);
    return this;
  }

  thenNothingWasSent(): this {
    expect(this.backend.sent()).toEqual([]);
    return this;
  }

  thenTheProgressPlayedWithNoAccountStays(): this {
    const kept = this.keptAnonymous;
    expect(kept !== undefined && sameContent(kept, this.anonymous!)).toBe(true);
    return this;
  }
}
