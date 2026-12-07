import type { ProgressGateway } from '../../../src/application/ports/progress-gateway';
import type { Session } from '../../../src/application/ports/session';
import { GameProgress } from '../../../src/domain/progress/game-progress';
import type { GameId } from '../../../src/domain/shared/game-id';
import { contentOf } from '../engine/progress-content';
import { ProgressMother } from '../mothers/progress-mother';

// A double of the `ProgressGateway` port (issue #495). It records each sync. It answers the given
// progress, or an empty progress of the sent game. After `failWith()`, it rejects. After
// `meanwhile()`, it waits for an action before it answers, as a slow request does.
export class ProgressGatewayDouble implements ProgressGateway {
  private readonly requests: { session: Session; progress: GameProgress }[] = [];
  private answer: GameProgress | undefined;
  private failure: { thrown: unknown } | undefined;
  private slowAction: (() => Promise<void>) | undefined;

  answerWith(progress: GameProgress): void {
    this.answer = progress;
  }

  failWith(thrown: unknown): void {
    this.failure = { thrown };
  }

  // Runs `action` after each sync arrives and before the double answers.
  meanwhile(action: () => Promise<void>): void {
    this.slowAction = action;
  }

  async sync(session: Session, progress: GameProgress): Promise<GameProgress> {
    this.requests.push({ session, progress: ProgressMother.copyOf(progress) });
    await this.slowAction?.();
    if (this.failure !== undefined) throw this.failure.thrown;
    return this.answer ?? GameProgress.start(contentOf(progress).gameId);
  }

  sent(): readonly { session: Session; progress: GameProgress }[] {
    return this.requests;
  }

  sentGames(): GameId[] {
    return this.requests.map(({ progress }) => contentOf(progress).gameId);
  }
}
