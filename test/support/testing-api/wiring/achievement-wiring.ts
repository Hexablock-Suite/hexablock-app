import { CountMoveEvent } from '../../../../src/application/achievements/count-move-event';
import type { AchievementCounterRepository } from '../../../../src/application/ports/achievement-counter-repository';

// The one place of test/ where a Testing API gets `CountMoveEvent` (issue #495).
// `ListAchievements` is in `progress-wiring.ts`.
export function countMoveEventOver(counters: AchievementCounterRepository): CountMoveEvent {
  return new CountMoveEvent(counters);
}
