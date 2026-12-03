import { ProgressOwner } from '../../../src/application/ports/progress-owner';
import type { ProgressRepository } from '../../../src/application/ports/progress-repository';
import { GameProgress } from '../../../src/domain/progress/game-progress';
import { LevelId } from '../../../src/domain/progress/level-id';
import { ProgressRecord } from '../../../src/domain/progress/progress-model';
import { Stars } from '../../../src/domain/progress/stars';
import type { GameId } from '../../../src/domain/shared/game-id';
import { Score } from '../../../src/domain/shared/score';

// A double of the `ProgressRepository` port of the anonymous player, for a start of a level.
// It counts the reads of `load()`.
export class GameProgressDouble implements ProgressRepository {
  readonly load = jest.fn(async (): Promise<GameProgress | undefined> => this.read());

  private constructor(private readonly read: () => GameProgress | undefined) {}

  // A repository that keeps a won result of each level of `won` for the game `gameId`.
  // With no level, it keeps no progress, as a new device does.
  static withWon(gameId: GameId, ...won: string[]): GameProgressDouble {
    const progress = GameProgress.start(gameId);
    for (const levelId of won) {
      progress.recordLevel(
        ProgressRecord.of({
          gameId,
          score: Score.of(0),
          levelId: LevelId.of(levelId),
          stars: Stars.of(1),
        }),
      );
    }
    return new GameProgressDouble(() => (won.length === 0 ? undefined : progress));
  }

  // A repository whose `load()` throws.
  static unreadable(message: string): GameProgressDouble {
    return new GameProgressDouble(() => {
      throw new Error(message);
    });
  }

  async owner(): Promise<ProgressOwner> {
    return ProgressOwner.anonymous;
  }

  async update(): Promise<undefined> {
    return undefined;
  }
}
