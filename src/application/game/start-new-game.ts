import { Result } from '../result';
import type { UseCase } from '../use-case';
import type { EndedSavedGame, EndSavedGameRequest } from './end-saved-game';
import type { MoveResult } from './move-result';
import type { StartGameRequest } from './start-game';

// Starts a new game and ends the saved game that it replaces (SAV-08, SAV-14, #529, #531, #627,
// docs/architecture/flows.md). The player chose a new game, or the saved game cannot be
// continued (SAV-11), or nothing was saved. Any screen that starts a game over a saved one calls
// this use case, so none can forget the score of the left game.
// It runs `StartGame` first and `EndSavedGame` after it, one after the other: each one takes its
// own turn of the saved game, and none runs inside the turn of the other (decision 61). So the
// end takes its turn before any move of the new game.
// A failed start answers its failure, and it ends nothing: the old game and its saved game stay.
// A started game answers its `MoveResult`, with the pending sync of the left score, if it has one.
// A failed end never fails the start: the answer holds its `save-failed` error as `saveFailure`,
// the saved game stays, and a later action tries again (SAV-08). The logging aspect of each use
// case keeps both failures.
// No exception leaves `execute()`, because the two use cases that it calls never throw
// (decision 28).
export class StartNewGame<TCell, TCoord, TView> implements UseCase<
  StartGameRequest,
  MoveResult<TCell, TCoord, TView>
> {
  constructor(
    private readonly startGame: UseCase<StartGameRequest, MoveResult<TCell, TCoord, TView>>,
    private readonly endSavedGame: UseCase<EndSavedGameRequest, EndedSavedGame>,
  ) {}

  async execute(request: StartGameRequest): Promise<Result<MoveResult<TCell, TCoord, TView>>> {
    const started = await this.startGame.execute(request);
    if (!started.ok) return started;
    const ended = await this.endSavedGame.execute({});
    const notes: EndedSavedGame = ended.ok ? ended.value : { saveFailure: ended.error };
    return Result.success({ ...started.value, ...notes });
  }
}
