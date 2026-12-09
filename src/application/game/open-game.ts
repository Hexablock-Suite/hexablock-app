import { FailureCode, Result } from '../result';
import type { UseCase } from '../use-case';
import type { FindSavedGameRequest, FoundSavedGame } from './find-saved-game';
import type { MoveResult } from './move-result';
import type { StartGameRequest } from './start-game';

// The answer of `OpenGame`: a saved game of what opens waits for the player, or a new game
// started.
export type OpenedGame<TCell, TCoord, TView> =
  | { readonly saved: true }
  | { readonly saved: false; readonly started: MoveResult<TCell, TCoord, TView> };

// Opens the game of a screen (SAV-09, SAV-11, SAV-14, SAV-15, #530, #531, #627,
// docs/architecture/flows.md). It looks for the saved game of what opens, the request `levelId`:
// - A saved game that can be continued answers `saved`. The screen asks the player, and the use case
//   starts nothing and changes nothing, so a player who leaves the question loses nothing.
// - No saved game, or a saved game that cannot be continued (`load-failed`, SAV-11), starts a new
//   game through `StartNewGame`, which ends the left one.
// - An owner or a record that cannot be read gives `read-failed` and starts no game, so the record
//   stays (SAV-15). A new game that fails to start gives its own failure code.
// The two use cases run one after the other, and none runs inside the turn of the other
// (decision 61). No exception leaves `execute()`, because both never throw (decision 28).
export class OpenGame<TCell, TCoord, TView> implements UseCase<
  StartGameRequest,
  OpenedGame<TCell, TCoord, TView>
> {
  constructor(
    private readonly findSavedGame: UseCase<FindSavedGameRequest, FoundSavedGame>,
    private readonly startNewGame: UseCase<StartGameRequest, MoveResult<TCell, TCoord, TView>>,
  ) {}

  async execute(request: StartGameRequest): Promise<Result<OpenedGame<TCell, TCoord, TView>>> {
    const found = await this.findSavedGame.execute(request);
    if (found.ok && found.value.saved) return Result.success({ saved: true });
    if (!found.ok && found.error.code !== FailureCode.loadFailed) return found;
    const started = await this.startNewGame.execute(request);
    if (!started.ok) return started;
    return Result.success({ saved: false, started: started.value });
  }
}
