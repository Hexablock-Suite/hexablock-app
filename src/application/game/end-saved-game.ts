import { caughtError, FailureCode, Result } from '../result';
import type { UseCase } from '../use-case';
import type { SavedGameNotes, SavedGameScore } from './saved-game-score';

// The request of `EndSavedGame`. It has no member: each `EndSavedGame` means one game and figure.
export type EndSavedGameRequest = Readonly<Record<string, never>>;

// The answer of `EndSavedGame`. It is empty when no score of a left game waits.
export type EndedSavedGame = SavedGameNotes;

// Ends the saved game of a game with no levels that the player does not continue (SAV-08, #529,
// docs/architecture/flows.md): the player chose a new game, or the saved game cannot be
// continued (#530). Opening a game ends nothing.
// It runs after `StartGame`: `SaveProgress` takes the progress model of the running game.
// It records the pending score of the left game through `SaveProgress` and then removes its record.
// After a successful save, it hands back the pending sync of the game, as `FinishGame` does.
// A refused save keeps the record and gives `save-failed`. The new game goes on, and a later
// action tries again. A record that cannot be read gives `save-failed` too and stays.
// No exception leaves `execute()` (decision 28).
export class EndSavedGame implements UseCase<EndSavedGameRequest, EndedSavedGame> {
  constructor(private readonly savedScore: SavedGameScore) {}

  async execute(_request: EndSavedGameRequest): Promise<Result<EndedSavedGame>> {
    try {
      return await this.savedScore.endLeftGame();
    } catch (thrown) {
      return Result.failure(caughtError(FailureCode.saveFailed, thrown));
    }
  }
}
