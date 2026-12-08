import { FailureCode, type Result } from '../result';
import type { UseCase } from '../use-case';
import type { ContinueSavedGameRequest } from './continue-saved-game';
import type { MoveResult } from './move-result';
import type { StartGameRequest } from './start-game';

// The answer «continue» of the player (SAV-09, SAV-11, #530, #627, docs/architecture/flows.md). It
// continues the saved game. A saved game that cannot be continued, which `ContinueSavedGame` answers
// with `load-failed`, gives a new game through `StartNewGame`, with no error: the progress stays,
// and the new game ends the left one (SAV-11). The request holds the level of that new game. The
// logging aspect of `ContinueSavedGame` keeps the failure.
// Any other failure answers as it is. An owner or a record that cannot be read gives `read-failed`,
// and the use case starts no game, so the record stays (SAV-15). A new game that fails to start
// gives its own failure code.
// The two use cases run one after the other, and none runs inside the turn of the other
// (decision 61). No exception leaves `execute()`, because both never throw (decision 28).
export class ContinueOrStartGame<TCell, TCoord, TView> implements UseCase<
  StartGameRequest,
  MoveResult<TCell, TCoord, TView>
> {
  constructor(
    private readonly continueSavedGame: UseCase<
      ContinueSavedGameRequest,
      MoveResult<TCell, TCoord, TView>
    >,
    private readonly startNewGame: UseCase<StartGameRequest, MoveResult<TCell, TCoord, TView>>,
  ) {}

  async execute(request: StartGameRequest): Promise<Result<MoveResult<TCell, TCoord, TView>>> {
    const continued = await this.continueSavedGame.execute({});
    if (continued.ok || continued.error.code !== FailureCode.loadFailed) return continued;
    return this.startNewGame.execute(request);
  }
}
