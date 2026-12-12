import { BundledLevelRepository } from '../../../src/adapters/bundled-level-repository';
import { LocalAchievementCounterRepository } from '../../../src/adapters/local-achievement-counter-repository';
import { LocalProgressRepository } from '../../../src/adapters/local-progress-repository';
import type { AchievementCounterRepository } from '../../../src/application/ports/achievement-counter-repository';
import type { LevelRepository } from '../../../src/application/ports/level-repository';
import type { ProgressRepository } from '../../../src/application/ports/progress-repository';
import { InMemoryKeyValueStore } from '../adapters/in-memory-key-value-store';
import { delivered } from '../engine/value-receiver';
import { LevelFileMother } from '../mothers/level-file-mother';

// The three ports that `ListAchievements` reads, as doubles that record the id of the game of each
// read (issue #495). Each one answers with the real repository behind it. The level repository
// holds the invented level files of `LevelFileMother`, so no bundled level is read (#639). The
// reads of the counters go to `counterReads()`, and the reads of the levels and of the progress go
// to `reads()`.
export class AchievementReadRecordingDouble {
  private readonly read: string[] = [];
  private readonly counterRead: string[] = [];
  private readonly files = new BundledLevelRepository(LevelFileMother.inventedLevels());
  private readonly local = new LocalProgressRepository(new InMemoryKeyValueStore());
  private readonly saved = new LocalAchievementCounterRepository(new InMemoryKeyValueStore());

  readonly levels: LevelRepository = {
    list: (gameId) => {
      this.read.push(`levels ${delivered(gameId)}`);
      return this.files.list(gameId);
    },
    unavailable: (gameId) => this.files.unavailable(gameId),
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
    load: (owner, gameId) => {
      this.counterRead.push(delivered(gameId));
      return this.saved.load(owner, gameId);
    },
    save: (owner, counted) => this.saved.save(owner, counted),
  };

  reads(): readonly string[] {
    return this.read;
  }

  counterReads(): readonly string[] {
    return this.counterRead;
  }
}
