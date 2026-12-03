import { ApiDtoMapper } from '../../../../src/adapters/api/api-dto-mapper';
import { ApiLeaderboardGateway } from '../../../../src/adapters/api/api-leaderboard-gateway';
import type {
  GlobalLeaderboardDto,
  LevelLeaderboardDto,
} from '../../../../src/adapters/api/leaderboard-api';
import { SessionManager } from '../../../../src/adapters/session-manager';
import type { Leaderboard, LeaderboardRecord } from '../../../../src/application/ports/leaderboard';
import type { Session } from '../../../../src/application/ports/session';
import { InMemorySecretStore } from '../../adapters/in-memory-secret-store';
import { apiFailureOf } from '../../doubles/api-failure-of';
import { LeaderboardApiDouble } from '../../doubles/leaderboard-api-double';
import { delivered } from '../../engine/value-receiver';
import { GameIdMother } from '../../mothers/game-id-mother';
import { LevelMother } from '../../mothers/level-mother';
import { TestingApi } from '../testing-api';
import { leaderboardsOver } from '../wiring/leaderboard-wiring';
import type { Board } from './leaderboard-testing-api';

// The plain values of a record of a board.
function valuesOf(record: LeaderboardRecord) {
  switch (record.kind) {
    case 'score':
      return [delivered(record.score)];
    case 'standing':
      return [
        delivered(record.stars),
        record.levelsCompleted,
        delivered(record.moves),
        delivered(record.elapsed),
      ];
    case 'level':
      return [delivered(record.stars), delivered(record.moves), delivered(record.elapsed)];
  }
}

// The Testing API of the leaderboards over the real `ApiLeaderboardGateway`, `ApiDtoMapper` and
// `SessionManager` (issues #495 and #581). The boards are those of Hexa Fit and of `fit-01`.
export class LeaderboardBackendTestingApi extends TestingApi<Leaderboard> {
  private readonly api = new LeaderboardApiDouble();
  private readonly sessions = new SessionManager(new InMemorySecretStore());
  private readonly useCases = leaderboardsOver(
    this.sessions,
    new ApiLeaderboardGateway(this.api, new ApiDtoMapper()),
  );

  givenASignedInDevice(session: Session): this {
    return this.arrange(() => this.sessions.write(session));
  }

  givenTheBackendBoards(global: GlobalLeaderboardDto, level: LevelLeaderboardDto): this {
    this.api.keep(global, level);
    return this;
  }

  // A call with the status `status`, or with no answer when there is no status.
  givenTheBoardCallFails(status: number | undefined): this {
    this.api.failWith(apiFailureOf(status));
    return this;
  }

  whenTheBoardIsRead(board: Board): Promise<this> {
    return board === 'global' ? this.whenTheGlobalBoardIsRead() : this.whenTheLevelBoardIsRead();
  }

  whenTheGlobalBoardIsRead(): Promise<this> {
    return this.act(() => this.useCases.global.execute({ gameId: GameIdMother.fit() }));
  }

  whenTheLevelBoardIsRead(): Promise<this> {
    return this.act(() =>
      this.useCases.level.execute({
        gameId: GameIdMother.fit(),
        levelId: LevelMother.id('fit-01'),
      }),
    );
  }

  // Each row as its rank, its user name, the kind of its record and the values of the record.
  thenTheRowsAre(...rows: unknown[][]): this {
    expect(
      this.value().rows.map(({ rank, username, record }) => [
        rank,
        username,
        record.kind,
        ...valuesOf(record),
      ]),
    ).toEqual(rows);
    return this;
  }

  thenTheSentTokensAre(...tokens: string[]): this {
    expect(this.api.tokens()).toEqual(tokens);
    return this;
  }
}
