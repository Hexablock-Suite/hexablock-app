import type { GameEvent } from '../../engine/events/game-events';
import type { MatchId } from '../../engine/match-id';
import type { GameId } from '../../shared/game-id';
import type { ColorStack } from './color-stack';
import { RunTransferred } from './run-transferred';
import { StackCleared } from './stack-cleared';
import { StackPlaced } from './stack-placed';
import type { TileCount } from './tile-count';

// One step of the cascade of the last Hexa Sort turn (#293): the placement that starts it, a
// transfer of a top run or a clear of a stack. `SortState` keeps the steps of a turn in the order
// in which they happened, so its photo gives one event for each step in that order, and a clear
// comes right after the transfer that filled its stack. A step never changes.
export interface CascadeStep {
  // The event of this step in the game `game` and the match `match`.
  eventOf(game: GameId, match: MatchId): GameEvent;
}

// The placement of `stack` on the cell `at` (#857). The state keeps the stack as the player placed
// it, because the cascade can change it in the same turn.
export class PlaceStep<TCoord> implements CascadeStep {
  constructor(
    private readonly at: TCoord,
    private readonly stack: ColorStack,
  ) {
    Object.freeze(this);
  }

  eventOf(game: GameId, match: MatchId): GameEvent {
    return new StackPlaced(game, match, this.at, this.stack);
  }
}

// The transfer of `run`, the top run of the stack at `from`, onto the stack at `to`. The state gives
// the run when it makes the transfer (#857), because a later step can move its tiles again.
export class TransferStep<TCoord> implements CascadeStep {
  constructor(
    private readonly from: TCoord,
    private readonly to: TCoord,
    private readonly run: ColorStack,
  ) {
    Object.freeze(this);
  }

  eventOf(game: GameId, match: MatchId): GameEvent {
    return new RunTransferred(game, match, this.from, this.to, this.run);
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
