import type { Outcome } from '../../domain/engine/events/outcome';
import { GameResult } from '../../domain/progress/progress-model';
import type { GameId } from '../../domain/shared/game-id';
import type { Score } from '../../domain/shared/score';
import type { ProgressOwner } from '../ports/progress-owner';
import type { ProgressRepository } from '../ports/progress-repository';
import type { SavedGame, SavedGameTurn } from '../ports/saved-game';
import { pendingSyncOf, type PendingSync } from '../progress/pending-sync';
import type { SyncProgressRequest } from '../progress/sync-progress';
import { caughtError, FailureCode, Result, type UseCaseError } from '../result';
import type { UseCase } from '../use-case';

// What a step of the saved game adds to the answer of a use case (#529).
// - `saveFailure`: a write or a removal of the saved game, or the save of a left score before a
//   write, failed. It has the code `save-failed`. The action succeeds all the same.
// - `sync`: the pending sync of the game, after the score of a left game reached the progress.
export interface SavedGameNotes {
  readonly saveFailure?: UseCaseError;
  readonly sync?: PendingSync;
}

// The answer of the save of a finished game, with the failure of the removal of its record.
export interface SavedEnd {
  readonly saved: Result<void>;
  readonly saveFailure?: UseCaseError;
}

// The application service of the saved game of one game with no levels on one board figure
// (SAV-05 and SAV-08, #529, classes.md decision 61). `ApplyMove`, `UndoMove`, `RedoMove`,
// `FinishGame` and `EndSavedGame` use it. A game with levels and a root with no local store
// have none, so the composition root gives it to no use case of theirs.
// The saved game holds the pending score of the game in progress, outside `GameProgress`, so no
// stored high score ever goes down. Each step runs in a turn of the `SavedGame` port, so the
// writes of a record keep the order of the actions, and the owner is read inside the turn.
// A record that the running game did not write or continue holds the score of a left game.
// No step removes it or writes over it before `SaveProgress` saves that score in the progress.
export class SavedGameScore {
  constructor(
    private readonly savedGame: SavedGame,
    private readonly progress: Pick<ProgressRepository, 'owner'>,
    private readonly saveProgress: UseCase<GameResult, void>,
    private readonly gameId: GameId,
    private readonly syncProgress?: UseCase<SyncProgressRequest, void>,
  ) {}

  // Keeps the score of `answer`, the answer of an accepted action of the running game.
  // The move that ends a game writes nothing, because `FinishGame` saves its result. It still
  // waits for the earlier writes, so the answers keep the order of the actions.
  // It never rejects.
  async after(answer: {
    readonly outcome: Outcome;
    readonly score: Score;
  }): Promise<SavedGameNotes> {
    try {
      return await this.savedGame.inTurn(async (turn) =>
        answer.outcome.endsTheGame() ? {} : this.keepIn(turn, answer.score),
      );
    } catch (thrown) {
      return { saveFailure: caughtError(FailureCode.saveFailed, thrown) };
    }
  }

  // Records the score of a left game. It succeeds with no note when no score waits.
  // It fails when the progress refuses the score, and it rejects when the record cannot be read.
  endLeftGame(): Promise<Result<SavedGameNotes>> {
    return this.savedGame.inTurn(async (turn) =>
      this.recordLeft(turn, await this.progress.owner()),
    );
  }

  // Runs `save`, the save of the result of the running game that ended, and removes the record of
  // that game after a success. A refused save keeps it. The record of a left game that still
  // waits stays too. `save` runs before the first `await`, so `SaveProgress` takes the played
  // copy of the ended game.
  async saveEnded(save: () => Promise<Result<void>>): Promise<SavedEnd> {
    const saving = save();
    try {
      await this.savedGame.inTurn(async (turn) => {
        if ((await saving).ok) await turn.removeOwn(await this.progress.owner());
      });
    } catch (thrown) {
      return { saved: await saving, saveFailure: caughtError(FailureCode.saveFailed, thrown) };
    }
    return { saved: await saving };
  }

  // Writes `score` over the record, after the score of a left game reached the progress.
  private async keepIn(turn: SavedGameTurn, score: Score): Promise<SavedGameNotes> {
    const owner = await this.progress.owner();
    const left = await this.recordLeft(turn, owner);
    if (!left.ok) return { saveFailure: left.error };
    try {
      await turn.keep(owner, score);
      return left.value;
    } catch (thrown) {
      return { ...left.value, saveFailure: caughtError(FailureCode.saveFailed, thrown) };
    }
  }

  // Saves the score of a left game through `SaveProgress`, then removes its record (SAV-08).
  // A removal that fails keeps the record, and a later save of the same score changes nothing,
  // because the progress keeps the highest score (DS-12).
  private async recordLeft(
    turn: SavedGameTurn,
    owner: ProgressOwner,
  ): Promise<Result<SavedGameNotes>> {
    const score = await turn.leftScore(owner);
    if (score === undefined) return Result.success({});
    const saved = await this.saveProgress.execute(
      GameResult.endless({ gameId: this.gameId, score }),
    );
    if (!saved.ok) return Result.failure(saved.error);
    const sync =
      this.syncProgress === undefined
        ? {}
        : { sync: pendingSyncOf(this.syncProgress, [this.gameId]) };
    try {
      await turn.remove(owner);
      return Result.success(sync);
    } catch (thrown) {
      return Result.success({ ...sync, saveFailure: caughtError(FailureCode.saveFailed, thrown) });
    }
  }
}
