import type { Outcome } from '../../domain/engine/events/outcome';
import type { LevelId } from '../../domain/progress/level-id';
import type { Score } from '../../domain/shared/score';
import type { ProgressOwner } from '../ports/progress-owner';
import type { ProgressRepository } from '../ports/progress-repository';
import type { SavedGame, SavedGameTurn } from '../ports/saved-game';
import type { PendingSync } from '../progress/pending-sync';
import type { SavedProgress } from '../progress/save-progress';
import { caughtError, FailureCode, type Result, type UseCaseError } from '../result';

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
  readonly saved: Result<SavedProgress>;
  readonly saveFailure?: UseCaseError;
}

// The parts of an answer of the running game that the saved game reads. A `MoveResult` has them.
export interface KeptAnswer {
  readonly outcome: Outcome;
  readonly score: Score;
  readonly levelId?: LevelId;
}

// The steps of the saved game of one game on one board figure (#529, #531, classes.md
// decision 61). `ApplyMove`, `UndoMove`, `RedoMove`, `FinishGame`, `KeepSavedGame` and
// `EndSavedGame` use it, and none of them asks which kind of game runs. `SavedGameScore` holds
// the steps of a game with no levels, and `SavedLevelGame` those of a game with levels.
export interface SavedGameKeeper {
  // Keeps or removes the record after `answer`, the answer of the running game. It never rejects.
  after(answer: KeptAnswer): Promise<SavedGameNotes>;
  // Ends the saved game that the new running game replaces. `EndSavedGame` calls it, after `StartGame`.
  // It rejects when the record cannot be read.
  endLeftGame(): Promise<Result<SavedGameNotes>>;
  // Runs `save`, the save of the result of the running game that ended, and removes the record of
  // that game after a success.
  saveEnded(save: () => Promise<Result<SavedProgress>>): Promise<SavedEnd>;
}

// Removes the record of `owner` only when the game of the turn wrote it. The record of another game
// stays: it holds a left game that nobody saved yet (SAV-08, SAV-14).
export async function removeOwnRecord(turn: SavedGameTurn, owner: ProgressOwner): Promise<void> {
  if (turn.wroteRecordOf(owner)) await turn.remove(owner);
}

// The step `saveEnded()` of both kinds of game. It removes the record of the ended game after a
// successful save. A refused save keeps it, and the record of another game stays too. `save`
// runs before the first `await`, so `SaveProgress` takes the played copy of the ended game.
export async function removeAfterSave(
  savedGame: SavedGame,
  progress: Pick<ProgressRepository, 'owner'>,
  save: () => Promise<Result<SavedProgress>>,
): Promise<SavedEnd> {
  const saving = save();
  try {
    await savedGame.inTurn(async (turn) => {
      if ((await saving).ok) await removeOwnRecord(turn, await progress.owner());
    });
  } catch (thrown) {
    return { saved: await saving, saveFailure: caughtError(FailureCode.saveFailed, thrown) };
  }
  return { saved: await saving };
}
