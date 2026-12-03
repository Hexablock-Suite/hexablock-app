import type { GameRepository } from '../../../src/application/ports/game-repository';

// A double of the `GameRepository` port that fails on every read (issue #495).
export class UnreadableGameRepositoryDouble implements GameRepository<
  unknown,
  unknown,
  unknown,
  never
> {
  current(): never {
    throw new Error('The repository cannot read.');
  }

  replace(_game: unknown): void {}

  playedCopyOf(): undefined {
    return undefined;
  }
}
