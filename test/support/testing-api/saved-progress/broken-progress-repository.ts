import { ProgressOwner } from '../../../../src/application/ports/progress-owner';
import type { ProgressRepository } from '../../../../src/application/ports/progress-repository';
import type { GameProgress } from '../../../../src/domain/progress/game-progress';

// A double of the `ProgressRepository` port whose `load()` rejects with `error` (issue #495).
export class BrokenProgressRepository implements ProgressRepository {
  constructor(private readonly error: Error = new Error('The store is gone.')) {}

  load(): Promise<GameProgress | undefined> {
    return Promise.reject(this.error);
  }

  owner(): Promise<ProgressOwner> {
    return Promise.resolve(ProgressOwner.anonymous);
  }

  update(): Promise<void> {
    return Promise.resolve();
  }
}
