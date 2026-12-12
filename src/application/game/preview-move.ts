import type { BoardState } from '../../domain/engine/board/board-state';
import type { Cloneable } from '../../domain/engine/cloneable';
import type { SpaceOf } from '../../domain/engine/turn/rules';
import type { GameRepository } from '../ports/game-repository';
import { caughtError, FailureCode, Result, UseCaseError } from '../result';
import type { UseCase } from '../use-case';

// The request of `PreviewMove`: the moves to ask about, in order of preference.
export interface PreviewMoveRequest<TMove> {
  readonly moves: readonly TMove[];
}

// The answer of `PreviewMove`: the position in the request of the first move that the rules
// accept, or `undefined` when they accept none, and the spaces that this move would clear (#825).
// `cleared` holds each space once. It is empty when the rules accept no move, when the accepted
// move clears nothing, and for a variant that marks no cleared space in its preview.
export interface MovePreview<TCoord> {
  readonly accepted: number | undefined;
  readonly cleared: readonly TCoord[];
}

// Tells which of some moves the running game would accept first now, without playing any (#291,
// #715). The game screen asks it while the player drags a piece, so the board shows the spaces of
// the piece in green or in red and repeats no rule of the game (decision 14). One drop can mean
// several places, as on a triangle board, and the rules choose among them: the first move that
// they accept is the move of the drop, so one pointer position costs one call. It asks only the
// root, `GameEngine.accepts()` (decision 26), which asks the rules with `IGameRules.accepts()` and
// plays no turn. So the state, the undo history and the level clock stay as they were: a turn on a
// copy would start the clock through `TimedRulesDecorator`. A paused or ended game accepts no move,
// so it answers none (GEN-09). A request with no move answers none.
// Since #825 the answer also holds the spaces that the accepted move would clear, so the board of
// Hexa Lines marks the lines that a drop completes. `GameEngine.spacesClearedBy()` gives them from
// the rules and changes nothing. No exception leaves `execute()`. The failures:
// - `no-running-game`: the repository has no engine.
// - `read-failed`: the repository or the engine throws.
export class PreviewMove<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
> implements UseCase<PreviewMoveRequest<TMove>, MovePreview<SpaceOf<TState>>> {
  constructor(private readonly games: GameRepository<TCell, TCoord, TMove, TState>) {}

  async execute(request: PreviewMoveRequest<TMove>): Promise<Result<MovePreview<SpaceOf<TState>>>> {
    try {
      const engine = this.games.current();
      if (engine === undefined) {
        return Result.failure(new UseCaseError(FailureCode.noRunningGame, 'No game is running.'));
      }
      const position = request.moves.findIndex((move) => engine.accepts(move));
      if (position < 0) return Result.success({ accepted: undefined, cleared: [] });
      return Result.success({
        accepted: position,
        cleared: engine.spacesClearedBy(request.moves[position]),
      });
    } catch (thrown) {
      return Result.failure(caughtError(FailureCode.readFailed, thrown));
    }
  }
}
