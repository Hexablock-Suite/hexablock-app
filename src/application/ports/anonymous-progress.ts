import type { GameId } from '../../domain/shared/game-id';
import type { ProgressOwner } from './progress-owner';

// The anonymous space of the local progress (D27, issue #46, classes.md decision 66): the progress
// that the player saves with no account. It is a second role of the one progress
// repository, `LocalProgressRepository`, so `SaveProgress` and `ListLevels` do not see it (ISP).
// `AnonymousAdoption` merges it into the progress of the account when a session opens and at app
// start (MRG-04, #565), and `SyncProgress` merges it before it sends the progress. A sign-in merges
// it into the previous owner of the device first, when one exists, and else into the new account
// (MRG-05, #476). The repository never merges it by itself: a read of the progress writes nothing.
export interface AnonymousProgress {
  // Merges the anonymous progress of the game into the progress of `owner` with
  // `GameProgress.mergeWith()` (DS-12), then forgets the anonymous progress. It forgets it only
  // after the merged progress is saved, so a failed save keeps it. A game with no anonymous
  // progress and the anonymous owner change nothing.
  mergeAnonymousInto(owner: ProgressOwner, gameId: GameId): Promise<void>;
}
