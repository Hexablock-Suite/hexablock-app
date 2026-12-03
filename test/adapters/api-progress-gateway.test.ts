import { ApiDtoMapper } from '../../src/adapters/api/api-dto-mapper';
import { ApiProgressGateway } from '../../src/adapters/api/api-progress-gateway';
import type {
  ProgressApi,
  ProgressDto,
  SyncProgressDto,
} from '../../src/adapters/api/progress-api';
import { Session } from '../../src/application/ports/session';
import { GameProgress } from '../../src/domain/progress/game-progress';
import { LevelId } from '../../src/domain/progress/level-id';
import { ProgressRecord } from '../../src/domain/progress/progress-model';
import { Stars } from '../../src/domain/progress/stars';
import { ElapsedTime } from '../../src/domain/shared/elapsed-time';
import { GameId } from '../../src/domain/shared/game-id';
import { Moves } from '../../src/domain/shared/moves';
import { Score } from '../../src/domain/shared/score';

// #46 (APP-FR-13, decision 22): `ApiProgressGateway` sends the local progress through the transport
// interface `ProgressApi`, and `ApiDtoMapper` turns the progress into a `SyncProgressDto` and the
// answer `ProgressDto` into a `GameProgress`.

const SORT = GameId.of('hexa-sort');
const ADA = new Session('token-of-ada', '0b6f6a4e-1c2d-4e5f-8a9b-0c1d2e3f4a5b');
const level = (gameId: GameId, id: string, stars: number, moves: number, ms?: number, score = 0) =>
  ProgressRecord.of({
    gameId,
    score: Score.of(score),
    levelId: LevelId.of(id),
    stars: Stars.of(stars),
    moves: Moves.of(moves),
    elapsedMs: ms === undefined ? undefined : ElapsedTime.ofMs(ms),
  });

function progressOf(gameId: GameId, ...records: ProgressRecord[]): GameProgress {
  const progress = GameProgress.start(gameId);
  for (const record of records) progress.recordLevel(record);
  return progress;
}

const EMPTY_ANSWER = (gameId: string): ProgressDto => ({
  gameId,
  highScore: null,
  updatedAt: '2026-11-27T10:00:00.000Z',
  results: [],
});

// A transport that records each call and gives `answer`, or rejects with `failure`.
class FakeProgressApi implements ProgressApi {
  readonly calls: { token: string; body: SyncProgressDto }[] = [];
  constructor(
    private readonly answer?: ProgressDto,
    private readonly failure?: unknown,
  ) {}
  syncProgress(token: string, body: SyncProgressDto): Promise<ProgressDto> {
    this.calls.push({ token, body });
    if (this.failure !== undefined) return Promise.reject(this.failure);
    return Promise.resolve(this.answer ?? EMPTY_ANSWER(body.gameId));
  }
}

const gatewayOver = (api: ProgressApi) => new ApiProgressGateway(api, new ApiDtoMapper());

describe('ApiProgressGateway', () => {
  // Sort saved its results with no time before #46. The backend asks for the time (DS-5).
  // Since #574 `SyncProgress` leaves such a result out (SYN-05), and the mapper still skips it,
  // because each field of `LevelResultDto` is required. #583 can delete this case.
  it('should_leave_out_a_level_result_with_no_time_when_the_progress_syncs', async () => {
    const api = new FakeProgressApi();

    await gatewayOver(api).sync(
      ADA,
      progressOf(SORT, level(SORT, 'sort-01', 2, 12), level(SORT, 'sort-02', 3, 8, 30000)),
    );

    expect(api.calls[0]?.body).toEqual({
      gameId: 'hexa-sort',
      results: [{ levelId: 'sort-02', stars: 3, moves: 8, elapsedMs: 30000 }],
    });
  });
});
