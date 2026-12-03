import { LeaderboardFailure } from '../../../../src/application/ports/leaderboard-gateway';
import type { Leaderboard } from '../../../../src/application/ports/leaderboard';
import type { Session } from '../../../../src/application/ports/session';
import { FailureCode } from '../../../../src/application/result';
import { LeaderboardGatewayDouble } from '../../doubles/leaderboard-gateway-double';
import { SessionStoreDouble } from '../../doubles/session-store-double';
import { GameIdMother } from '../../mothers/game-id-mother';
import { LevelMother } from '../../mothers/level-mother';
import { TestingApi } from '../testing-api';
import { leaderboardsOver } from '../wiring/leaderboard-wiring';

export type Board = 'global' | 'level';

// The Testing API of `GetGlobalLeaderboard` and `GetLevelLeaderboard` with no aspect (issue #495).
// The global board is the one of Hexa Lines, and the level board is the one of `fit-01`.
export class LeaderboardTestingApi extends TestingApi<Leaderboard> {
  private readonly sessions = new SessionStoreDouble();
  private readonly backend = new LeaderboardGatewayDouble();
  private readonly useCases = leaderboardsOver(this.sessions, this.backend);
  private thrown: unknown;

  givenNoSession(): this {
    return this;
  }

  givenASignedInPlayer(session: Session): this {
    this.sessions.keep(session);
    return this;
  }

  givenASessionStoreThatCannotBeRead(): this {
    this.sessions.failReadsAfter(0);
    return this;
  }

  givenTheBackendRefusesTheToken(): this {
    return this.throwing(new LeaderboardFailure(FailureCode.sessionExpired, 'GET answered 401.'));
  }

  givenTheBackendHoldsNoBoardOfTheLevel(): this {
    return this.throwing(new LeaderboardFailure(FailureCode.levelHasNoBoard, 'GET answered 404.'));
  }

  givenTheBackendGivesNoAnswer(): this {
    return this.throwing(
      new LeaderboardFailure(FailureCode.backendUnreachable, 'GET got no answer.'),
    );
  }

  givenTheGatewayThrowsAnotherValue(): this {
    return this.throwing(new RangeError('A score needs a whole number of 0 or more, not -1.'));
  }

  whenTheBoardIsRead(board: Board): Promise<this> {
    return board === 'global' ? this.whenTheGlobalBoardIsRead() : this.whenTheLevelBoardIsRead();
  }

  whenTheGlobalBoardIsRead(): Promise<this> {
    return this.act(() => this.useCases.global.execute({ gameId: GameIdMother.lines() }));
  }

  whenTheLevelBoardIsRead(): Promise<this> {
    return this.act(() =>
      this.useCases.level.execute({
        gameId: GameIdMother.fit(),
        levelId: LevelMother.id('fit-01'),
      }),
    );
  }

  thenTheBackendCallsAre(...calls: string[]): this {
    expect(this.backend.calls()).toEqual(calls);
    return this;
  }

  thenNoBackendIsCalled(): this {
    expect(this.backend.calls()).toEqual([]);
    return this;
  }

  thenTheCauseIsTheValueThatTheGatewayThrew(): this {
    expect(this.error().cause).toBe(this.thrown);
    return this;
  }

  thenTheSessionIsKept(session: Session): this {
    expect(this.sessions.keptSession()).toBe(session);
    return this;
  }

  thenNoSessionIsKept(): this {
    expect(this.sessions.keptSession()).toBeUndefined();
    return this;
  }

  private throwing(thrown: unknown): this {
    this.thrown = thrown;
    this.backend.failWith(thrown);
    return this;
  }
}
