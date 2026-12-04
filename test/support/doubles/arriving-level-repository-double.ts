import type { LevelRepository } from '../../../src/application/ports/level-repository';
import type { LevelDefinition } from '../../../src/domain/progress/level-definition';
import type { LevelId } from '../../../src/domain/progress/level-id';
import type { GameId } from '../../../src/domain/shared/game-id';
import type { LevelFile } from '../mothers/level-file-mother';
import { levelDefinitionOf } from '../../../src/adapters/level-file-section';

// A double of the `LevelRepository` port in which a newer copy of a level can arrive (#523).
// A newer copy takes the place of the copy with the same level id, as the joined list of the
// root does after a refresh of the backend. The double counts the reads of one or more levels.
export class ArrivingLevelRepositoryDouble implements LevelRepository {
  private levels: LevelDefinition[];
  private arriving: LevelDefinition | undefined;
  private count = 0;

  constructor(files: readonly LevelFile[]) {
    this.levels = files.map((file) => levelDefinitionOf(file));
  }

  // The copy `file` is in each read from now on.
  arrive(file: LevelFile): void {
    this.take(levelDefinitionOf(file));
  }

  // The next read still gives the old copy. The copy `file` is in each read after it.
  arriveAfterTheNextRead(file: LevelFile): void {
    this.arriving = levelDefinitionOf(file);
  }

  reads(): number {
    return this.count;
  }

  async list(): Promise<LevelDefinition[]> {
    return this.read();
  }

  async levelOf(_gameId: GameId, levelId: LevelId): Promise<LevelDefinition | undefined> {
    return this.read().find((level) => level.levelId().equals(levelId));
  }

  async unavailable(): Promise<never[]> {
    return [];
  }

  private read(): LevelDefinition[] {
    this.count += 1;
    const read = [...this.levels];
    if (this.arriving !== undefined) this.take(this.arriving);
    this.arriving = undefined;
    return read;
  }

  private take(newer: LevelDefinition): void {
    this.levels = this.levels.map((level) =>
      level.levelId().equals(newer.levelId()) ? newer : level,
    );
  }
}
