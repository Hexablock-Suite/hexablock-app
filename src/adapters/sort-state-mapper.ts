import type { GameEvent } from '../domain/engine/events/game-events';
import type { ColorStack } from '../domain/variants/hexa-sort/color-stack';
import { RunTransferred } from '../domain/variants/hexa-sort/run-transferred';
import type { SortView } from '../domain/variants/hexa-sort/sort-state';
import { StackCleared } from '../domain/variants/hexa-sort/stack-cleared';
import { StackPlaced } from '../domain/variants/hexa-sort/stack-placed';
import { onlyValue, valueOf } from './delivered';
import type { AnimationStep, StateMapper } from './state-mapper';

export interface SortCellView {
  // Bottom to top. A free space has no colors.
  readonly colors: readonly string[];
}

export interface SortPayloadView {
  // One view for each slot of the tray, from the first slot. An empty slot has no colors.
  readonly tray: readonly SortCellView[];
  readonly goalsDone: number;
  readonly goalsNeeded: number;
}

const FREE: SortCellView = Object.freeze({ colors: Object.freeze([]) });

// The mapper of the Sort screen. The view of a Sort state holds no coordinate (issue #423):
// `TCoord` is the coordinate of the spaces of the animation steps only (#293). It reads each value
// with the helpers of `delivered.ts` (rule R-no-delivery-call, issue #408).
export class SortStateMapper<TCoord> implements StateMapper<
  ColorStack,
  SortView,
  SortCellView,
  SortPayloadView,
  TCoord
> {
  toView(cell: ColorStack): SortCellView {
    const colors = valueOf(cell);
    return colors.length === 0 ? FREE : { colors: colors.map((color) => valueOf(color)) };
  }

  freeView(): SortCellView {
    return FREE;
  }

  // The animation of a placement (#293): the placed stack snaps into its cell, then each step of
  // the cascade in its order. A transfer bumps the stack that receives the tiles, and a cleared
  // stack flashes as a wave of one space. It reads each event with `deliverTo()`, so no code
  // compares two boards. Another event gives no step. The snap plays `place` and the clear plays
  // `stack-cleared` when it starts (#699). A transfer plays no sound.
  animationOf(events: readonly GameEvent[]): readonly AnimationStep<TCoord>[] {
    return events.flatMap((event): AnimationStep<TCoord>[] => {
      if (event instanceof StackPlaced) {
        return [{ kind: 'snap', spaces: [placedAt(event)], cue: 'place' }];
      }
      if (event instanceof RunTransferred) return [{ kind: 'bump', spaces: [receiverOf(event)] }];
      if (event instanceof StackCleared) {
        return [{ kind: 'wave', spaces: [clearedAt(event)], cue: 'stack-cleared' }];
      }
      return [];
    });
  }

  // A view that delivers no data, or delivers it twice, throws an Error.
  toPayload(payload: SortView): SortPayloadView {
    return onlyValue<SortPayloadView>((keep) =>
      payload.deliverTo({
        receive: (tray, goalsDone, goalsNeeded) =>
          keep({
            tray: tray.map((slot) => (slot === undefined ? FREE : this.toView(slot))),
            goalsDone: valueOf(goalsDone),
            goalsNeeded: valueOf(goalsNeeded),
          }),
      }),
    );
  }
}

// The cell of the placed stack of a `StackPlaced` event, as an adapter of the edge reads it (#293).
function placedAt<TCoord>(event: StackPlaced<TCoord>): TCoord {
  return onlyValue<TCoord>((keep) =>
    event.deliverTo({ receive: (_gameId, _matchId, at) => keep(at) }),
  );
}

// The cell that takes the run of a `RunTransferred` event (#293).
function receiverOf<TCoord>(event: RunTransferred<TCoord>): TCoord {
  return onlyValue<TCoord>((keep) =>
    event.deliverTo({ receive: (_gameId, _matchId, _from, to) => keep(to) }),
  );
}

// The cell of the cleared stack of a `StackCleared` event (#293).
function clearedAt<TCoord>(event: StackCleared<TCoord>): TCoord {
  return onlyValue<TCoord>((keep) =>
    event.deliverTo({ receive: (_gameId, _matchId, at) => keep(at) }),
  );
}
