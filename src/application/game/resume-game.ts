import type { BoardState } from '../../domain/engine/board/board-state';
import type { Cloneable } from '../../domain/engine/cloneable';
import type { GameRepository } from '../ports/game-repository';
import { caughtError, FailureCode, Result, UseCaseError } from '../result';
import type { UseCase } from '../use-case';

// The request of `ResumeGame`. It has no member: the resume acts on the running game.
export type ResumeGameRequest = Readonly<Record<string, never>>;

// Resumes the running game after `PauseGame` (#295): «continue» on the pause sign calls it.
// It calls only the root, `GameEngine.resume()` (decision 26). The game goes on from the same
// board and score, it accepts moves again (GEN-09), and the clock of a level counts again from
// now (TIM-04). A game with no pause stays as it is. It answers no value. No exception leaves
// `execute()`. The failures:
// - `no-running-game`: the repository has no engine.
// - `resume-failed`: the repository or the engine throws.
export class ResumeGame<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
> implements UseCase<ResumeGameRequest, void> {
  constructor(private readonly games: GameRepository<TCell, TCoord, TMove, TState>) {}

  async execute(_request: ResumeGameRequest): Promise<Result<void>> {
    try {
      const engine = this.games.current();
      if (engine === undefined) {
        return Result.failure(new UseCaseError(FailureCode.noRunningGame, 'No game is running.'));
      }
      engine.resume();
      return Result.success(undefined);
    } catch (thrown) {
      return Result.failure(caughtError(FailureCode.resumeFailed, thrown));
    }
  }
}
