import type { GameId } from '../../domain/shared/game-id';
import type { AnonymousCounters } from '../ports/anonymous-counters';
import type { AnonymousProgress } from '../ports/anonymous-progress';
import { ProgressOwner } from '../ports/progress-owner';
import type { ProgressRepository } from '../ports/progress-repository';
import type { DeviceSavedGames, SavedGame, SavedGameTurn } from '../ports/saved-game';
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
// The saved games follow the progress too (SAV-17, #532): after the merges of a session that opens,
// each saved game that the player played with no account moves to the previous owner of the device,
// and with no previous owner to the new owner. The saved game of a game and figure that the target
// already holds stays, and the anonymous one is left as it is. The pending score of a moved record
// goes to no progress, so the sync after the sign-in sends none.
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
// The service reads `gameIds`, the id of each registered game, and `savedGames`, the saved game of
// each game and board figure.
export class AnonymousAdoption {
  constructor(
    private readonly progress: ProgressRepository,
    private readonly anonymous: AnonymousProgress,
    private readonly counters: AnonymousCounters,
    private readonly gameIds: readonly GameId[],
    private readonly savedGames: DeviceSavedGames,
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
  // After the merges, each saved game that a player played with no account moves to the previous
  // owner of the device, when one exists, and else to `owner` (SAV-17, #532, MRG-05). So another
  // account never reads it. A failed move gives a `save-failed` error, stops no other move and
  // leaves the anonymous saved game where it was.
  async whenASessionOpens(
    owner: ProgressOwner,
    previousOwner?: ProgressOwner,
  ): Promise<readonly UseCaseError[]> {
    const failed: UseCaseError[] = [];
    for (const gameId of this.gameIds) {
      await this.keepingFailure(failed, () => this.anonymous.mergeAnonymousInto(owner, gameId));
      await this.keepingFailure(failed, () => this.counters.mergeAnonymousInto(owner, gameId));
    }
    await this.movingSavedGames(previousOwner ?? owner, failed);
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

  // Moves each anonymous saved game of the device into `owner`, in its own `try`.
  private async movingSavedGames(owner: ProgressOwner, failed: UseCaseError[]): Promise<void> {
    let savedGames: readonly SavedGame[] = [];
    await this.keepingFailure(failed, async () => {
      savedGames = this.savedGames.all();
    });
    for (const savedGame of savedGames) {
      await this.keepingFailure(failed, () =>
        savedGame.inTurn((turn) => this.moveInto(turn, owner)),
      );
    }
  }

  // Moves the anonymous record of the saved game of the turn to `owner`: it writes the record under
  // the key of `owner` first and removes the anonymous record after it, so a failed write keeps it.
  // A record of `owner` for the same game and figure stays, and the anonymous record is left as it
  // is (SAV-17). Layer 3 only stores the text, so this method holds the choice.
  private async moveInto(turn: SavedGameTurn, owner: ProgressOwner): Promise<void> {
    if ((await turn.recordOf(ProgressOwner.anonymous)) === undefined) return;
    if ((await turn.recordOf(owner)) !== undefined) return;
    await turn.copy(ProgressOwner.anonymous, owner);
    await turn.remove(ProgressOwner.anonymous);
  }

  private async adoptInto(owner: ProgressOwner, gameId: GameId): Promise<void> {
    if ((await this.progress.load(owner, gameId)) !== undefined) return;
    await this.anonymous.mergeAnonymousInto(owner, gameId);
  }
}
