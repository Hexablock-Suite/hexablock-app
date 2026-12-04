import type { BoardState } from '../../domain/engine/board/board-state';
import type { Cloneable } from '../../domain/engine/cloneable';
import type { GameRepository } from '../ports/game-repository';
import { caughtError, FailureCode, Result, UseCaseError } from '../result';
import type { UseCase } from '../use-case';

// The request of `PauseGame`. It has no member: the pause acts on the running game.
export type PauseGameRequest = Readonly<Record<string, never>>;

// Pauses the running game (#295): the pause sign of the game screen calls it, so no screen calls
// the engine. It calls only the root, `GameEngine.pause()` (decision 26). The paused game accepts
// no move, undo or redo until `ResumeGame` (GEN-09), and the paused time does not count in the
// time of a level (TIM-04, decision 19, #428). The engine keeps both rules: a pause of a game
// that has ended, or of a game that is already paused, changes nothing. It answers no value,
// because the board and the score do not change. No exception leaves `execute()`. The failures:
// - `no-running-game`: the repository has no engine.
// - `pause-failed`: the repository or the engine throws, for example on a game with no start.
export class PauseGame<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
> implements UseCase<PauseGameRequest, void> {
  constructor(private readonly games: GameRepository<TCell, TCoord, TMove, TState>) {}

  async execute(_request: PauseGameRequest): Promise<Result<void>> {
    try {
      const engine = this.games.current();
      if (engine === undefined) {
        return Result.failure(new UseCaseError(FailureCode.noRunningGame, 'No game is running.'));
      }
      engine.pause();
      return Result.success(undefined);
    } catch (thrown) {
      return Result.failure(caughtError(FailureCode.pauseFailed, thrown));
    }
  }
}
