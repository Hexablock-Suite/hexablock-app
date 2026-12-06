import type { BoardState } from '../../domain/engine/board/board-state';
import type { Cloneable } from '../../domain/engine/cloneable';
import type { ElapsedTime } from '../../domain/shared/elapsed-time';
import type { GameRepository } from '../ports/game-repository';
import { caughtError, FailureCode, Result, UseCaseError } from '../result';
import type { UseCase } from '../use-case';

// The request of `ReadPlayTime`. It has no member: it reads the running game.
export type ReadPlayTimeRequest = Readonly<Record<string, never>>;

// Gives the time of play of the running game (#685), so the game screen of a timed game shows it
// going up each second between two moves and reads no clock (#175). It asks only the root,
// `GameEngine.elapsedTime()` (decisions 26 and 27), which reads the level clock of the game
// (decision 19). So the clock keeps every rule of the time: the time before the first turn and the
// paused time do not count (TIM-04, #428), the time stays still after the end, and a continued game
// goes on from its saved time (SAV-13, #531). It changes nothing in the game. It answers the
// `ElapsedTime` of a timed game, and `undefined` for a game with no timer, as `MoveResult.elapsedMs`
// does. No exception leaves `execute()`. The failures:
// - `no-running-game`: the repository has no engine.
// - `read-failed`: the repository or the engine throws.
export class ReadPlayTime<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
> implements UseCase<ReadPlayTimeRequest, ElapsedTime | undefined> {
  constructor(private readonly games: GameRepository<TCell, TCoord, TMove, TState>) {}

  async execute(_request: ReadPlayTimeRequest): Promise<Result<ElapsedTime | undefined>> {
    try {
      const engine = this.games.current();
      if (engine === undefined) {
        return Result.failure(new UseCaseError(FailureCode.noRunningGame, 'No game is running.'));
      }
      return Result.success(engine.elapsedTime());
    } catch (thrown) {
      return Result.failure(caughtError(FailureCode.readFailed, thrown));
    }
  }
}
