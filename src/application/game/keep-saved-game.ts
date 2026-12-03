import type { BoardState } from '../../domain/engine/board/board-state';
import type { Cloneable } from '../../domain/engine/cloneable';
import { Outcome } from '../../domain/engine/events/outcome';
import type { GameRepository } from '../ports/game-repository';
import { caughtError, FailureCode, Result } from '../result';
import type { UseCase } from '../use-case';
import { moveResultOf } from './move-result';
import type { SavedGameKeeper, SavedGameNotes } from './saved-game-keeper';

// The request of `KeepSavedGame`. It has no member: it means one game and figure.
export type KeepSavedGameRequest = Readonly<Record<string, never>>;

// The answer of `KeepSavedGame`, as the answer of an action carries it.
export type KeptSavedGame = SavedGameNotes;

// Writes the saved game of the running game again, when its screen closes and when the app goes
// to the background (SAV-13, #531, docs/architecture/flows.md). So the record holds the time of
// play of that moment, also after a long wait with no move.
// It writes nothing when no game runs, when the game has no accepted action and when it has
// ended: the record of a won level whose save failed then stays as the last move left it.
// A failed write gives a success with a `saveFailure`, as an action does.
// No exception leaves `execute()` (decision 28).
export class KeepSavedGame<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
> implements UseCase<KeepSavedGameRequest, KeptSavedGame> {
  constructor(
    private readonly games: GameRepository<TCell, TCoord, TMove, TState>,
    private readonly savedGame: SavedGameKeeper,
  ) {}

  async execute(_request: KeepSavedGameRequest): Promise<Result<KeptSavedGame>> {
    try {
      const engine = this.games.current();
      if (engine === undefined || !engine.isInProgress()) return Result.success({});
      return Result.success(await this.savedGame.after(moveResultOf(engine, Outcome.playing)));
    } catch (thrown) {
      return Result.failure(caughtError(FailureCode.saveFailed, thrown));
    }
  }
}
