import type { BoardState } from '../../domain/engine/board/board-state';
import type { Cloneable } from '../../domain/engine/cloneable';
import type { LevelId } from '../../domain/progress/level-id';
import type { LevelDefinition } from '../../domain/progress/level-definition';
import type { ProgressRepository } from '../ports/progress-repository';
import type { ContinuableSavedGame } from '../ports/saved-game';
import { caughtError, FailureCode, Result } from '../result';
import type { UseCase } from '../use-case';

// The request of `FindSavedGame`: the level that the player opens. A game with no levels, and a
// start with no level id, has none. Each `FindSavedGame` means one game and figure.
export interface FindSavedGameRequest {
  readonly levelId?: LevelId;
}

// The answer of `FindSavedGame`: whether the player of the device has a saved game to continue.
export interface FoundSavedGame {
  readonly saved: boolean;
}

// Looks for the saved game of what the player opens, so the screen can ask whether to continue it
// (SAV-09, #530, #531, docs/architecture/flows.md). It reads the record of the owner of now. It
// builds no game and changes nothing, so a player who leaves the question loses nothing, and a
// player who only looks at another level keeps the saved one (SAV-14).
// A saved level answers `saved` only for its own level.
// A record that this app cannot continue gives `load-failed`. `OpenGame`, its caller, then starts a
// new game (SAV-11). An owner or a record that cannot be read gives `read-failed`. `OpenGame` then
// starts no game, so the record stays (SAV-15, #620). The logging aspect keeps each failure.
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

  async execute(request: FindSavedGameRequest): Promise<Result<FoundSavedGame>> {
    let record;
    try {
      record = await this.savedGame.savedPlayOf(await this.progress.owner());
    } catch (thrown) {
      return Result.failure(caughtError(FailureCode.readFailed, thrown));
    }
    try {
      const play = record?.();
      return Result.success({
        saved: play !== undefined && isOfLevel(play.level, request.levelId),
      });
    } catch (thrown) {
      return Result.failure(caughtError(FailureCode.loadFailed, thrown));
    }
  }
}

// Whether the saved copy `saved` is the copy of the level `opened`. With no copy and no level id,
// both name the game with no level.
function isOfLevel(saved: LevelDefinition | undefined, opened: LevelId | undefined): boolean {
  const levelId = saved?.levelId();
  if (levelId === undefined) return opened === undefined;
  return opened !== undefined && levelId.equals(opened);
}
