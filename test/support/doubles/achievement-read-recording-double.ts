import { BundledLevelRepository } from '../../../src/adapters/bundled-level-repository';
import { LocalAchievementCounterRepository } from '../../../src/adapters/local-achievement-counter-repository';
import { LocalProgressRepository } from '../../../src/adapters/local-progress-repository';
import type { AchievementCounterRepository } from '../../../src/application/ports/achievement-counter-repository';
import type { LevelRepository } from '../../../src/application/ports/level-repository';
import type { ProgressRepository } from '../../../src/application/ports/progress-repository';
import { InMemoryKeyValueStore } from '../adapters/in-memory-key-value-store';
import { delivered } from '../engine/value-receiver';

// The three ports that `ListAchievements` reads, as doubles that record the id of the game of each
// read (issue #495). Each one answers with the real repository behind it. The reads of the counters
// go to `counterReads()`, and the reads of the levels and of the progress go to `reads()`.
export class AchievementReadRecordingDouble {
  private readonly read: string[] = [];
  private readonly counterRead: string[] = [];
  private readonly bundled = new BundledLevelRepository();
  private readonly local = new LocalProgressRepository(new InMemoryKeyValueStore());
  private readonly saved = new LocalAchievementCounterRepository(new InMemoryKeyValueStore());

  readonly levels: LevelRepository = {
    list: (gameId) => {
      this.read.push(`levels ${delivered(gameId)}`);
      return this.bundled.list(gameId);
    },
    levelOf: (gameId, levelId) => this.bundled.levelOf(gameId, levelId),
    unavailable: (gameId) => this.bundled.unavailable(gameId),
  };

  readonly progress: ProgressRepository = {
    owner: () => this.local.owner(),
    load: (owner, gameId) => {
      this.read.push(`progress ${delivered(gameId)}`);
      return this.local.load(owner, gameId);
    },
    update: (owner, gameId, change) => this.local.update(owner, gameId, change),
  };

  readonly counters: AchievementCounterRepository = {
    load: (gameId) => {
      this.counterRead.push(delivered(gameId));
      return this.saved.load(gameId);
    },
    save: (counted) => this.saved.save(counted),
  };

  reads(): readonly string[] {
    return this.read;
  }

  counterReads(): readonly string[] {
    return this.counterRead;
  }
}
