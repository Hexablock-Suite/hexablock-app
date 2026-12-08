import { GameResult } from '../../domain/progress/progress-model';
import type { GameId } from '../../domain/shared/game-id';
import type { Score } from '../../domain/shared/score';
import type { ProgressOwner } from '../ports/progress-owner';
import type { ProgressRepository } from '../ports/progress-repository';
import type { SavedGame, SavedGameTurn } from '../ports/saved-game';
import { pendingSyncOf } from '../progress/pending-sync';
import type { SyncProgressRequest } from '../progress/sync-progress';
import { caughtError, FailureCode, Result } from '../result';
import type { OwnedResult, SavedProgress } from '../progress/save-progress';
import type { UseCase } from '../use-case';
import {
  removeAfterSave,
  type KeptAnswer,
  type SavedEnd,
  type SavedGameKeeper,
  type SavedGameNotes,
} from './saved-game-keeper';

// The application service of the saved game of one game with no levels on one board figure
// (SAV-05 and SAV-08, #529, classes.md decision 61). The use cases of the saved game take it
// through `SavedGameKeeper`. A game with levels has `SavedLevelGame` instead (#531), and a root
// with no local store has neither.
// The saved game holds the pending score of the game in progress, outside `GameProgress`, so no
// stored high score ever goes down. Each step runs in a turn of the `SavedGame` port, so the
// writes of a record keep the order of the actions, and the owner is read inside the turn.
// A record that the running game did not write or continue holds the score of a left game.
// No step removes it or writes over it before `SaveProgress` saves that score in the progress.
// A step reads the owner once and gives it to every call, `SaveProgress` too, so the record that
// it picks and the progress that gets its score belong to one owner (#619).
export class SavedGameScore implements SavedGameKeeper {
  constructor(
    private readonly savedGame: SavedGame,
    private readonly progress: Pick<ProgressRepository, 'owner'>,
    private readonly saveProgress: UseCase<OwnedResult, SavedProgress>,
    private readonly gameId: GameId,
    private readonly syncProgress?: UseCase<SyncProgressRequest, void>,
  ) {}

  // Keeps the score of `answer`, the answer of an accepted action of the running game.
  // The move that ends a game writes nothing, because `FinishGame` saves its result. It still
  // waits for the earlier writes, so the answers keep the order of the actions.
  // It never rejects.
  async after(answer: KeptAnswer): Promise<SavedGameNotes> {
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

  // The record of a left game that still waits for its score stays after the end of another game.
  saveEnded(save: () => Promise<Result<SavedProgress>>): Promise<SavedEnd> {
    return removeAfterSave(this.savedGame, this.progress, save);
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
    // A record of the running game holds no left score, and layer 2 reads no record of that game.
    if (turn.wroteRecordOf(owner)) return Result.success({});
    const score = (await turn.recordOf(owner))?.pendingScore;
    if (score === undefined) return Result.success({});
    const saved = await this.saveProgress.execute({
      owner,
      result: GameResult.endless({ gameId: this.gameId, score }),
    });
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
