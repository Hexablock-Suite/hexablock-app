import type { GameId } from '../../domain/shared/game-id';
import type { AnonymousCounters } from '../ports/anonymous-counters';
import type { AnonymousProgress } from '../ports/anonymous-progress';
import { ProgressOwner } from '../ports/progress-owner';
import type { ProgressRepository } from '../ports/progress-repository';
import { caughtError, FailureCode, Result, type UseCaseError } from '../result';

// The one entry of the adoption of the anonymous progress (MRG-04, #565, D27, classes.md
// decision 66). The anonymous progress is the progress that a player saves with no account. The
// adoption merges it into the progress of an account with `AnonymousProgress.mergeAnonymousInto()`,
// which forgets the anonymous progress only after it saves the merged progress.
// The achievement counters follow the progress (ACH-11, #467): at each moment of a session, the
// anonymous counters of a game merge into the same owner right after the progress of that game,
// through `AnonymousCounters.mergeAnonymousInto()`. The best count is the higher one and the totals
// add. The counters adopt at no app start: a signed-in player sees the counters that were saved with
// no account before #467 after the next sign-in.
// The service is explicit: each caller is visible in the code, and no aspect runs it. A read of the
// progress never adopts, so `ProgressRepository.load()` writes nothing.
// It has two moments, and a caller names the moment that it needs:
// 1. A session opens (`Login` and `Register`, through `keptSession()`). `intoThePreviousOwner()`
//    runs before the new session is stored (MRG-05, #476). `whenASessionOpens()` runs after it
//    (#473). Both moments merge the counters of a game after its progress.
// 2. The app starts (`CompositionRoot.adoptAnonymousProgress()`). `atAppStart()` gives the
//    anonymous progress to a signed-in owner whose key of a game holds no progress. An owner that
//    is anonymous adopts nothing.
// `SyncProgress` keeps its own merge step, so a failed adoption is not lost: a successful sync or
// the next sign-in merges it again. The next start does so only while the key of the owner holds no
// progress of the game.
// The service reads `gameIds`, the id of each registered game.
export class AnonymousAdoption {
  constructor(
    private readonly progress: ProgressRepository,
    private readonly anonymous: AnonymousProgress,
    private readonly counters: AnonymousCounters,
    private readonly gameIds: readonly GameId[],
  ) {}

  // Merges the anonymous progress of each game into `owner`, the owner that the device held before
  // the new session. It rejects at the first failed merge, so the sign-in fails and keeps no new
  // session (MRG-05, #476). The counters merge into the same owner, so another account never gets
  // them.
  async intoThePreviousOwner(owner: ProgressOwner): Promise<void> {
    for (const gameId of this.gameIds) {
      await this.anonymous.mergeAnonymousInto(owner, gameId);
      await this.counters.mergeAnonymousInto(owner, gameId);
    }
  }

  // Merges the anonymous progress of each game into `owner`, the owner of the session that is
  // stored. A failed merge gives a `save-failed` error and stops no other merge: the progress and
  // the counters of a game merge each in their own `try`. The anonymous progress of a failed merge
  // stays, and the next sync merges again (#473). The anonymous counters of a failed merge stay too,
  // and the next sign-in merges them again (ACH-11).
  async whenASessionOpens(owner: ProgressOwner): Promise<readonly UseCaseError[]> {
    const failed: UseCaseError[] = [];
    for (const gameId of this.gameIds) {
      await this.keepingFailure(failed, () => this.anonymous.mergeAnonymousInto(owner, gameId));
      await this.keepingFailure(failed, () => this.counters.mergeAnonymousInto(owner, gameId));
    }
    return failed;
  }

  // Gives the anonymous progress of each game to the owner of the device, when the key of that owner
  // holds no progress of the game (MRG-04). A game with stored progress adopts nothing, and so does
  // the anonymous owner. A failed adoption of a game gives a `save-failed` failure, stops no other
  // game and keeps the anonymous progress of that game. The failure holds the first error. No
  // exception leaves this method (decision 28).
  async atAppStart(): Promise<Result<void>> {
    try {
      const owner = await this.progress.owner();
      if (owner.equals(ProgressOwner.anonymous)) return Result.success(undefined);
      const failed: UseCaseError[] = [];
      for (const gameId of this.gameIds) {
        try {
          await this.adoptInto(owner, gameId);
        } catch (thrown) {
          failed.push(caughtError(FailureCode.saveFailed, thrown));
        }
      }
      return failed.length === 0 ? Result.success(undefined) : Result.failure(failed[0]);
    } catch (thrown) {
      return Result.failure(caughtError(FailureCode.loadFailed, thrown));
    }
  }

  // Runs `merge` and adds a `save-failed` error to `failed` when it rejects.
  private async keepingFailure(failed: UseCaseError[], merge: () => Promise<void>): Promise<void> {
    try {
      await merge();
    } catch (thrown) {
      failed.push(caughtError(FailureCode.saveFailed, thrown));
    }
  }

  private async adoptInto(owner: ProgressOwner, gameId: GameId): Promise<void> {
    if ((await this.progress.load(owner, gameId)) !== undefined) return;
    await this.anonymous.mergeAnonymousInto(owner, gameId);
  }
}
