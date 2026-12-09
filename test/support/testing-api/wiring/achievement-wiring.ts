import { CountMoveEvent } from '../../../../src/application/achievements/count-move-event';
import type { AchievementCounterRepository } from '../../../../src/application/ports/achievement-counter-repository';
import type { ProgressRepository } from '../../../../src/application/ports/progress-repository';

// The one place of test/ that constructs `CountMoveEvent` (issue #495).
// `ListAchievements` is in `progress-wiring.ts`. `CountMoveEvent` reads the owner of the counters
// from the progress repository (#467).
export function countMoveEventOver(
  counters: AchievementCounterRepository,
  progress: Pick<ProgressRepository, 'owner'>,
): CountMoveEvent {
  return new CountMoveEvent(counters, progress);
}
