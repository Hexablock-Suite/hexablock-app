import type { ProgressGateway } from '../../../src/application/ports/progress-gateway';
import { GameProgress } from '../../../src/domain/progress/game-progress';
import { contentOf } from '../engine/progress-content';

// A double of the `ProgressGateway` port (issue #495) that holds each request until `release()`.
export class HeldProgressGateway implements ProgressGateway {
  private finish: (() => void) | undefined;
  private start: () => void = () => undefined;
  private reply: GameProgress | undefined;
  readonly started: Promise<void> = new Promise((resolve) => {
    this.start = resolve;
  });

  answerWith(progress: GameProgress): void {
    this.reply = progress;
  }

  sync(_session: unknown, progress: GameProgress): Promise<GameProgress> {
    const { gameId } = contentOf(progress);
    this.start();
    return new Promise((resolve) => {
      this.finish = () => resolve(this.reply ?? GameProgress.start(gameId));
    });
  }

  release(): void {
    this.finish?.();
  }
}
