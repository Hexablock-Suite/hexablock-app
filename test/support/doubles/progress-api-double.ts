import type { ApiFailure } from '../../../src/adapters/api/api-failure';
import type {
  ProgressApi,
  ProgressDto,
  SyncProgressDto,
} from '../../../src/adapters/api/progress-api';

// A double of the transport `ProgressApi` (issue #495). It records each call. It answers the entry
// of the sent game, or an empty entry. After `failWith()`, it rejects.
export class ProgressApiDouble implements ProgressApi {
  private readonly asked: { token: string; body: SyncProgressDto }[] = [];
  private readonly entries = new Map<string, ProgressDto>();
  private failure: ApiFailure | undefined;
  private answeredGameId: string | undefined;

  keep(entry: ProgressDto): void {
    this.entries.set(entry.gameId, entry);
  }

  // Makes each answer name `gameId`, whatever game the call sends.
  answerTheGameId(gameId: string): void {
    this.answeredGameId = gameId;
  }

  failWith(failure: ApiFailure): void {
    this.failure = failure;
  }

  syncProgress(token: string, body: SyncProgressDto): Promise<ProgressDto> {
    this.asked.push({ token, body });
    if (this.failure !== undefined) return Promise.reject(this.failure);
    return Promise.resolve(
      this.entries.get(body.gameId) ?? {
        gameId: this.answeredGameId ?? body.gameId,
        highScore: null,
        updatedAt: '2026-12-03T10:00:00.000Z',
        results: [],
      },
    );
  }

  calls(): readonly { token: string; body: SyncProgressDto }[] {
    return this.asked;
  }
}
