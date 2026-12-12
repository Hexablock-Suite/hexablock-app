import type { Achievement } from '../../../../src/application/achievements/achievement';
import type { AchievementSummary } from '../../../../src/application/achievements/list-achievements';
import { AchievementReadRecordingDouble } from '../../doubles/achievement-read-recording-double';
import { TestingApi } from '../testing-api';
import { listAchievementsOver } from '../wiring/progress-wiring';

// The Testing API of the reads of `ListAchievements` (issue #495).
export class ListAchievementsLoadingTestingApi extends TestingApi<AchievementSummary[]> {
  private readonly ports = new AchievementReadRecordingDouble();
  private achievements: readonly Achievement[] = [];

  givenTheAchievements(...achievements: Achievement[]): this {
    this.achievements = achievements;
    return this;
  }

  whenTheAchievementsAreListed(): Promise<this> {
    const { levels, progress, counters } = this.ports;
    return this.act(() =>
      listAchievementsOver(levels, progress, counters, this.achievements).execute({}),
    );
  }

  // Compare the exact reads, including duplicates, without requiring an internal call order.
  thenTheLevelAndProgressReadsAre(...reads: string[]): this {
    expect([...this.ports.reads()].sort()).toEqual([...reads].sort());
    return this;
  }

  // Compare the exact counter reads without requiring an internal call order.
  thenTheCounterReadsAre(...games: string[]): this {
    expect([...this.ports.counterReads()].sort()).toEqual([...games].sort());
    return this;
  }
}
