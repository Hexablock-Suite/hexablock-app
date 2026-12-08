import { caughtError, FailureCode, Result } from '../result';
import type { UseCase } from '../use-case';
import type { SavedGameKeeper, SavedGameNotes } from './saved-game-keeper';

// The request of `EndSavedGame`. It has no member: each `EndSavedGame` means one game and figure.
export type EndSavedGameRequest = Readonly<Record<string, never>>;

// The answer of `EndSavedGame`. It is empty when no score of a left game waits.
export type EndedSavedGame = SavedGameNotes;

// Ends the saved game that a new game replaces (SAV-08, #529, #531, docs/architecture/flows.md):
// the player chose a new game, or the saved game cannot be continued (#530). Opening a game ends
// nothing. It runs after `StartGame`, and `StartNewGame` calls it after each start (#627).
// A game with no levels records the pending score of the left game through `SaveProgress`, whose
// progress model comes from the running game, and then removes its record. After a successful
// save, it hands back the pending sync of the game, as `FinishGame` does.
// A game with levels has no pending score. It removes the record only when it holds the level of
// the new game, so a start of another level keeps it (SAV-14).
// A refused save keeps the record and gives `save-failed`. The new game goes on, and a later
// action tries again. A record that cannot be read gives `save-failed` too and stays.
// No exception leaves `execute()` (decision 28).
export class EndSavedGame implements UseCase<EndSavedGameRequest, EndedSavedGame> {
  constructor(private readonly savedGame: SavedGameKeeper) {}

  async execute(_request: EndSavedGameRequest): Promise<Result<EndedSavedGame>> {
    try {
      return await this.savedGame.endLeftGame();
    } catch (thrown) {
      return Result.failure(caughtError(FailureCode.saveFailed, thrown));
    }
  }
}
