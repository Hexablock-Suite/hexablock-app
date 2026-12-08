import type { LevelRepository } from '../../../src/application/ports/level-repository';
import type { LevelDefinition } from '../../../src/domain/progress/level-definition';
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

  async unavailable(): Promise<never[]> {
    return [];
  }
}
