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

// Continues the saved game (SAV-09 to SAV-13, #530, #531, docs/architecture/flows.md). It asks
// the factories of the game for a new game of the saved draw and lets the root play the saved
// actions again. So the turn cycle rebuilds the board, the tray, the score, the streak, the
// position of the piece source, the move count and the undo history.
// A saved level is built from the copy of its record, so it reads no level repository: the board,
// the pieces and the stars are those of the copy that the player played, also when a newer copy
// exists or no source gives the level (SAV-12). It checks no lock: the level was open when the
// game started.
// After the replay, the root makes its clock go on from the saved time. So the time between
// leaving and continuing does not count, whatever the replay took (SAV-13).
// The replay keeps no event, and this use case has no publisher, so it counts nothing for the
// achievements (SAV-10).
// The replayed game must match the check values of the record: the score, the count of occupied
// spaces and, when the game counts them, the moves. A changed rule or draw gives other values.
// The record of a timed game holds a time, and the record of another game holds none.
// A continued game never offers to continue past a target: only a new move offers it (MER-13).
// A record that cannot be continued gives `load-failed`: no record, a record that cannot be
// understood, a level copy that the builder refuses, an action that the game refuses, or a
// check value that differs. The running game then stays as it was, and `ContinueOrStartGame`, its
// caller, starts a new game (SAV-11). The record stays, so the score rule of #529 keeps its pending
// score (SAV-08).
// An owner or a record that cannot be read gives `read-failed`. `ContinueOrStartGame` then starts no
// game, so the record stays as it is (SAV-15, #620).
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
    let owner, record;
    try {
      owner = await this.progress.owner();
      record = await this.savedGame.savedPlayOf(owner);
    } catch (thrown) {
      return Result.failure(caughtError(FailureCode.readFailed, thrown));
    }
    try {
      if (record === undefined) throw new RangeError('No saved game waits.');
      const play = record();
      const { level, elapsedTime } = play;
      const factory = this.factories.factoryFor(level);
      const engine = factory.createGame(play.draw);
      engine.replay(play.actions);
      if (elapsedTime !== undefined) engine.goOnFrom(elapsedTime);
      const result = moveResultOf(engine, Outcome.playing);
      check(result, play);
      const played = { level, progressModel: factory.createProgressModel() };
      this.savedGame.continueWith(owner, engine, played);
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
  const sameClock = (result.elapsedMs === undefined) === (play.elapsedTime === undefined);
  if (!result.score.equals(play.score) || !sameBoard || !sameMoves || !sameClock) {
    throw new RangeError('The saved game does not play again to its saved values.');
  }
}
