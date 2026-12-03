import type { AchievementCounterRepository } from '../../../src/application/ports/achievement-counter-repository';
import type { AchievementCounters } from '../../../src/domain/achievements/achievement-counters';

// A double of the `AchievementCounterRepository` port whose `load()` rejects (issue #495).
export class AchievementBrokenCountersDouble implements AchievementCounterRepository {
  load(): Promise<AchievementCounters> {
    return Promise.reject(new Error('The counters are gone.'));
  }

  save(): Promise<void> {
    return Promise.resolve();
  }
}
