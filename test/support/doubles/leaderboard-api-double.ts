import type { ApiFailure } from '../../../src/adapters/api/api-failure';
import type {
  GlobalLeaderboardDto,
  LeaderboardApi,
  LevelLeaderboardDto,
} from '../../../src/adapters/api/leaderboard-api';

// A double of the transport `LeaderboardApi` (issue #495). It records each token. It gives the
// given boards, or empty boards of Hexa Fit. After `failWith()`, it rejects.
export class LeaderboardApiDouble implements LeaderboardApi {
  private readonly asked: string[] = [];
  private global: GlobalLeaderboardDto = { gameId: 'hexa-fit', highScores: [], standings: [] };
  private level: LevelLeaderboardDto = { gameId: 'hexa-fit', levelId: 'fit-01', entries: [] };
  private failure: ApiFailure | undefined;

  keep(global: GlobalLeaderboardDto, level: LevelLeaderboardDto): void {
    this.global = global;
    this.level = level;
  }

  failWith(failure: ApiFailure): void {
    this.failure = failure;
  }

  globalLeaderboard(token: string): Promise<GlobalLeaderboardDto> {
    return this.answer(token, this.global);
  }

  levelLeaderboard(token: string): Promise<LevelLeaderboardDto> {
    return this.answer(token, this.level);
  }

  tokens(): readonly string[] {
    return this.asked;
  }

  private answer<T>(token: string, board: T): Promise<T> {
    this.asked.push(token);
    return this.failure === undefined ? Promise.resolve(board) : Promise.reject(this.failure);
  }
}
