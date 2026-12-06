import type { BoardState } from '../../domain/engine/board/board-state';
import type { Cloneable } from '../../domain/engine/cloneable';
import type { GameRepository } from '../ports/game-repository';
import { caughtError, FailureCode, Result, UseCaseError } from '../result';
import type { UseCase } from '../use-case';

// The request of `PreviewMove`: the move to ask about.
export interface PreviewMoveRequest<TMove> {
  readonly move: TMove;
}

// Tells whether the running game would accept a move now, without playing it (#291). The game
// screen asks it while the player drags a piece, so the board shows the spaces of the piece in
// green or in red and repeats no rule of the game (decision 14). It asks only the root,
// `GameEngine.accepts()` (decision 26), which asks the rules with `IGameRules.accepts()` and plays
// no turn. So the state, the undo history and the level clock stay as they were: a turn on a copy
// would start the clock through `TimedRulesDecorator`. A paused or ended game answers false
// (GEN-09). No exception leaves `execute()`. The failures:
// - `no-running-game`: the repository has no engine.
// - `read-failed`: the repository or the engine throws.
export class PreviewMove<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
> implements UseCase<PreviewMoveRequest<TMove>, boolean> {
  constructor(private readonly games: GameRepository<TCell, TCoord, TMove, TState>) {}

  async execute(request: PreviewMoveRequest<TMove>): Promise<Result<boolean>> {
    try {
      const engine = this.games.current();
      if (engine === undefined) {
        return Result.failure(new UseCaseError(FailureCode.noRunningGame, 'No game is running.'));
      }
      return Result.success(engine.accepts(request.move));
    } catch (thrown) {
      return Result.failure(caughtError(FailureCode.readFailed, thrown));
    }
  }
}
