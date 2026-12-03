import type { BoardState } from '../../domain/engine/board/board-state';
import type { Cloneable } from '../../domain/engine/cloneable';
import { Outcome } from '../../domain/engine/events/outcome';
import type { GameFactories } from '../ports/game-factories';
import type { ProgressRepository } from '../ports/progress-repository';
import type { ContinuableSavedGame, SavedPlay } from '../ports/saved-game';
import { caughtError, FailureCode, Result } from '../result';
import type { UseCase } from '../use-case';
import { moveResultOf, type MoveResult, type ViewOf } from './move-result';

// The request of `ContinueSavedGame`. It has no member: it means one game and figure.
export type ContinueSavedGameRequest = Readonly<Record<string, never>>;

// Continues the saved game of a game with no levels (SAV-09 to SAV-11, #530,
// docs/architecture/flows.md). It asks the factory of the game for a new game of the saved draw
// and lets the root play the saved actions again. So the turn cycle rebuilds the board, the tray,
// the score, the streak, the position of the piece source and the undo history.
// The replay keeps no event, and this use case has no publisher, so it counts nothing for the
// achievements (SAV-10).
// The replayed game must match the check values of the record: the score, the count of occupied
// spaces and, when the game counts them, the moves. A changed rule or draw gives other values.
// A continued game never offers to continue past a target: only a new move offers it (MER-13).
// A record that cannot be continued gives `load-failed`: no record, a record that cannot be read
// or understood, an action that the game refuses, or a check value that differs. The running game
// then stays as it was, and the screen starts a new game (SAV-11). The record stays, so the score
// rule of #529 keeps its pending score (SAV-08).
// No exception leaves `execute()` (decision 28).
export class ContinueSavedGame<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
> implements UseCase<ContinueSavedGameRequest, MoveResult<TCell, TCoord, ViewOf<TState>>> {
  constructor(
    private readonly savedGame: ContinuableSavedGame<TCell, TCoord, TMove, TState>,
    private readonly factories: GameFactories<TCell, TCoord, TMove, TState>,
    private readonly progress: Pick<ProgressRepository, 'owner'>,
  ) {}

  async execute(
    _request: ContinueSavedGameRequest,
  ): Promise<Result<MoveResult<TCell, TCoord, ViewOf<TState>>>> {
    try {
      const owner = await this.progress.owner();
      const play = await this.savedGame.savedPlayOf(owner);
      if (play === undefined) throw new RangeError('No saved game waits.');
      const factory = this.factories.factoryFor();
      const engine = factory.createGame(play.draw);
      engine.replay(play.actions);
      const result = moveResultOf(engine, Outcome.playing);
      check(result, play);
      this.savedGame.continueWith(owner, engine, { progressModel: factory.createProgressModel() });
      return Result.success(result);
    } catch (thrown) {
      return Result.failure(caughtError(FailureCode.loadFailed, thrown));
    }
  }
}

// Throws a RangeError when the replayed game differs from a check value of its record.
function check<TCell, TCoord, TMove>(
  result: MoveResult<TCell, TCoord>,
  play: SavedPlay<TMove>,
): void {
  const { moves } = result;
  const sameMoves =
    moves === undefined || play.moves === undefined
      ? moves === play.moves
      : moves.equals(play.moves);
  const sameBoard = result.cells.length === play.occupiedSpaces;
  if (!result.score.equals(play.score) || !sameBoard || !sameMoves) {
    throw new RangeError('The saved game does not play again to its saved values.');
  }
}
