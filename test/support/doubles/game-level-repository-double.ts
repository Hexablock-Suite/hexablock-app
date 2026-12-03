import type { LevelRepository } from '../../../src/application/ports/level-repository';
import { LevelDefinition } from '../../../src/domain/progress/level-definition';
import type { LevelId } from '../../../src/domain/progress/level-id';
import type { GameId } from '../../../src/domain/shared/game-id';

// A double of the `LevelRepository` port that holds the levels of `files`, in their order.
export class GameLevelRepositoryDouble implements LevelRepository {
  private readonly levels: LevelDefinition[];

  constructor(files: readonly Parameters<typeof LevelDefinition.of>[0][]) {
    this.levels = files.map((file) => LevelDefinition.of(file));
  }

  async list(): Promise<LevelDefinition[]> {
    return [...this.levels];
  }

  async levelOf(_gameId: GameId, levelId: LevelId): Promise<LevelDefinition | undefined> {
    return this.levels.find((level) => level.levelId().equals(levelId));
  }

  async unavailable(): Promise<never[]> {
    return [];
  }
}
