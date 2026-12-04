import type { ProgressGateway } from '../../../src/application/ports/progress-gateway';
import type { Session } from '../../../src/application/ports/session';
import { GameProgress } from '../../../src/domain/progress/game-progress';
import type { GameId } from '../../../src/domain/shared/game-id';
import { contentOf } from '../engine/progress-content';
import { ProgressMother } from '../mothers/progress-mother';

// A double of the `ProgressGateway` port (issue #495). It records each sync. It answers the given
// progress, or an empty progress of the sent game. After `failWith()`, it rejects.
export class ProgressGatewayDouble implements ProgressGateway {
  private readonly requests: { session: Session; progress: GameProgress }[] = [];
  private answer: GameProgress | undefined;
  private failure: { thrown: unknown } | undefined;

  answerWith(progress: GameProgress): void {
    this.answer = progress;
  }

  failWith(thrown: unknown): void {
    this.failure = { thrown };
  }

  sync(session: Session, progress: GameProgress): Promise<GameProgress> {
    this.requests.push({ session, progress: ProgressMother.copyOf(progress) });
    if (this.failure !== undefined) return Promise.reject(this.failure.thrown);
    return Promise.resolve(this.answer ?? GameProgress.start(contentOf(progress).gameId));
  }

  sent(): readonly { session: Session; progress: GameProgress }[] {
    return this.requests;
  }

  sentGames(): GameId[] {
    return this.requests.map(({ progress }) => contentOf(progress).gameId);
  }
}
