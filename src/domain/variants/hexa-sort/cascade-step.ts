import type { GameEvent } from '../../engine/events/game-events';
import type { MatchId } from '../../engine/match-id';
import type { GameId } from '../../shared/game-id';
import { RunTransferred } from './run-transferred';
import { StackCleared } from './stack-cleared';
import type { TileCount } from './tile-count';

// One step of the cascade of the last Hexa Sort turn (#293): a transfer of a top run or a clear
// of a stack. `SortState` keeps the steps of a turn in the order in which they happened, so its
// photo gives one event for each step in that order, and a clear comes right after the transfer
// that filled its stack. A step never changes.
export interface CascadeStep {
  // The event of this step in the game `game` and the match `match`.
  eventOf(game: GameId, match: MatchId): GameEvent;
}

// The transfer of the top run of the stack at `from` onto the stack at `to`.
export class TransferStep<TCoord> implements CascadeStep {
  constructor(
    private readonly from: TCoord,
    private readonly to: TCoord,
  ) {
    Object.freeze(this);
  }

  eventOf(game: GameId, match: MatchId): GameEvent {
    return new RunTransferred(game, match, this.from, this.to);
  }
}

// The clear of the stack at `at`, of `height` tiles (issue #361).
export class ClearStep<TCoord> implements CascadeStep {
  constructor(
    private readonly at: TCoord,
    private readonly height: TileCount,
  ) {
    Object.freeze(this);
  }

  eventOf(game: GameId, match: MatchId): GameEvent {
    return new StackCleared(game, match, this.at, this.height);
  }
}
