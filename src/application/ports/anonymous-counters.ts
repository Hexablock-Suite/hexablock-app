import type { GameId } from '../../domain/shared/game-id';
import type { ProgressOwner } from './progress-owner';

// The anonymous space of the local achievement counters (ACH-11, issue #467, classes.md decision
// 66): the counters that the player saves with no account. It is a second role of the one counter
// repository, `LocalAchievementCounterRepository`, so `CountMoveEvent` and `ListAchievements` do not
// see it (ISP), as `AnonymousProgress` is for the progress.
// `AnonymousAdoption` merges it into the counters of the account when a session opens. The
// repository never merges it by itself: a read of the counters writes nothing.
export interface AnonymousCounters {
  // Merges the anonymous counters of the game into the counters of `owner` with
  // `AchievementCounters.mergeWith()`, then forgets the anonymous counters. It forgets them only
  // after the merged counters are saved, so a failed save keeps them. A game with no anonymous
  // counters and the anonymous owner change nothing.
  mergeAnonymousInto(owner: ProgressOwner, gameId: GameId): Promise<void>;
}
