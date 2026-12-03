import { LocalProgressRepository } from '../../../../src/adapters/local-progress-repository';
import type { SessionNeed } from '../../../../src/application/aspects/session-aspect';
import { LeaderboardFailure } from '../../../../src/application/ports/leaderboard-gateway';
import { SyncFailure } from '../../../../src/application/ports/progress-gateway';
import { ProgressOwner } from '../../../../src/application/ports/progress-owner';
import type { Session } from '../../../../src/application/ports/session';
import { FailureCode } from '../../../../src/application/result';
import type { GameProgress } from '../../../../src/domain/progress/game-progress';
import { saveIn } from '../../adapters/saved-progress';
import { userIdOf } from '../../application/session-parts';
import { KeyValueStoreDouble } from '../../doubles/key-value-store-double';
import { LeaderboardGatewayDouble } from '../../doubles/leaderboard-gateway-double';
import { ProgressGatewayDouble } from '../../doubles/progress-gateway-double';
import { SessionStoreDouble } from '../../doubles/session-store-double';
import { sameContent } from '../../engine/progress-content';
import { GameIdMother } from '../../mothers/game-id-mother';
import { LevelMother } from '../../mothers/level-mother';
import { TestingApi } from '../testing-api';
import { wrappedLeaderboardsOver } from '../wiring/leaderboard-wiring';
import { wrappedSyncProgressOver } from '../wiring/progress-wiring';

const REFUSED = 'GET answered 401.';
const NO_ANSWER = 'GET got no answer.';

// The Testing API of `SessionAspect` (issue #495). It runs the aspect around the use cases that the
// root wraps with it: the two leaderboards and `SyncProgress`, over the real local progress.
export class SessionAspectTestingApi extends TestingApi {
  private readonly sessions = new SessionStoreDouble();
  private readonly boards = new LeaderboardGatewayDouble();
  private readonly backend = new ProgressGatewayDouble();
  private readonly progress = new LocalProgressRepository(new KeyValueStoreDouble(), this.sessions);
  private anonymous: GameProgress | undefined;
  private keptAnonymous: GameProgress | undefined;

  givenNoSession(): this {
    return this;
  }

  givenASignedInPlayer(session: Session): this {
    this.sessions.keep(session);
    return this;
  }

  givenTheLocalProgressOfThePlayer(session: Session, progress: GameProgress): this {
    return this.arrange(() => saveIn(this.progress, progress, session.owner()));
  }

  givenAProgressPlayedWithNoAccount(progress: GameProgress): this {
    this.anonymous = progress;
    return this.arrange(() => saveIn(this.progress, progress));
  }

  givenASessionStoreThatCannotBeRead(): this {
    this.sessions.failReadsAfter(0);
    return this;
  }

  givenASessionStoreThatCannotForgetTheToken(): this {
    this.sessions.failClears();
    return this;
  }

  givenTheBackendRefusesTheToken(): this {
    this.boards.failWith(new LeaderboardFailure(FailureCode.sessionExpired, REFUSED));
    this.backend.failWith(new SyncFailure(FailureCode.sessionExpired, REFUSED));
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
    if (this.anonymous === undefined) return;
    this.keptAnonymous = await this.progress.load(ProgressOwner.anonymous, GameIdMother.fit());
  }

  thenTheStoredSessionIs(session: Session): this {
    expect(this.sessions.keptSession()).toBe(session);
    return this;
  }

  thenNoTokenIsStored(): this {
    expect(this.sessions.keptSession()).toBeUndefined();
    return this;
  }

  thenTheOwnerIsThePlayerOf(session: Session): this {
    expect(this.sessions.keptOwner()).toBe(userIdOf(session));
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
