import type { BoardState } from '../../domain/engine/board/board-state';
import type { Cloneable } from '../../domain/engine/cloneable';
import type { ProgressRepository } from '../ports/progress-repository';
import type { ContinuableSavedGame } from '../ports/saved-game';
import { caughtError, FailureCode, Result } from '../result';
import type { UseCase } from '../use-case';

// The request of `FindSavedGame`. It has no member: each `FindSavedGame` means one game and figure.
export type FindSavedGameRequest = Readonly<Record<string, never>>;

// The answer of `FindSavedGame`: whether the player of the device has a saved game to continue.
export interface FoundSavedGame {
  readonly saved: boolean;
}

// Looks for the saved game of a game with no levels, so the screen can ask whether to continue it
// (SAV-09, #530, docs/architecture/flows.md). It reads the record of the owner of now. It builds
// no game and changes nothing, so a player who leaves the question loses nothing.
// A record that cannot be read, or that this app cannot continue, gives `load-failed`. The screen
// then starts a new game, and the logging aspect keeps the failure (SAV-11).
// No exception leaves `execute()` (decision 28).
export class FindSavedGame<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
> implements UseCase<FindSavedGameRequest, FoundSavedGame> {
  constructor(
    private readonly savedGame: ContinuableSavedGame<TCell, TCoord, TMove, TState>,
    private readonly progress: Pick<ProgressRepository, 'owner'>,
  ) {}

  async execute(_request: FindSavedGameRequest): Promise<Result<FoundSavedGame>> {
    try {
      const play = await this.savedGame.savedPlayOf(await this.progress.owner());
      return Result.success({ saved: play !== undefined });
    } catch (thrown) {
      return Result.failure(caughtError(FailureCode.loadFailed, thrown));
    }
  }
}
