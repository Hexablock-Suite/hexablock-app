import type { LevelRepository } from '../../../src/application/ports/level-repository';
import type { LevelDefinition } from '../../../src/domain/progress/level-definition';
import type { LevelId } from '../../../src/domain/progress/level-id';
import type { GameId } from '../../../src/domain/shared/game-id';
import { levelDefinitionOf } from '../../../src/adapters/level-file-section';

// A double of the `LevelRepository` port that holds the levels of `files`, in their order.
export class GameLevelRepositoryDouble implements LevelRepository {
  private readonly levels: LevelDefinition[];

  constructor(files: readonly Parameters<typeof levelDefinitionOf>[0][]) {
    this.levels = files.map((file) => levelDefinitionOf(file));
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
