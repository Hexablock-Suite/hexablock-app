import type { GameEvent } from '../domain/engine/events/game-events';
import type { GridTopology } from '../domain/engine/geometry/grid-topology';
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
// with the helpers of `delivered.ts` (rule R-no-delivery-call, issue #408). The topology of the
// figure gives the key of a space, so the mapper finds the stack of a space of an event (#857).
export class SortStateMapper<TCoord> implements StateMapper<
  ColorStack,
  SortView,
  SortCellView,
  SortPayloadView,
  TCoord
> {
  constructor(private readonly topology: GridTopology<TCoord>) {}

  toView(cell: ColorStack): SortCellView {
    const colors = valueOf(cell);
    return colors.length === 0 ? FREE : { colors: colors.map((color) => valueOf(color)) };
  }

  freeView(): SortCellView {
    return FREE;
  }

  // The animation of a placement (#293): the placed stack snaps into its cell, then each step of
  // the cascade in its order. In a transfer, the run travels from its stack to the receiving stack
  // (#857), which then bumps. A cleared stack flashes as a wave of one space. It reads each event
  // with `deliverTo()`, so no code compares two boards. Another event gives no step. The snap plays
  // `place` and the clear plays `stack-cleared` when it starts (#699). A transfer plays no sound.
  // Each stack of the cascade keeps its tiles until the step that changes it (#857): the giver until
  // its run leaves, the receiver until the run lands, and a cleared stack until its wave. `stacks`
  // holds the stack of each space as the events go by. It starts with the board before the move, and
  // each event says what it puts, moves or clears, so the mapper repeats no rule.
  animationOf(
    events: readonly GameEvent[],
    before: readonly (readonly [TCoord, SortCellView])[],
  ): readonly AnimationStep<TCoord, SortCellView>[] {
    const keyOf = (at: TCoord) => valueOf(this.topology.key(at));
    const stacks = new Map(before.map(([at, view]) => [keyOf(at), view]));
    const stackAt = (at: TCoord) => stacks.get(keyOf(at)) ?? FREE;
    return events.flatMap((event): AnimationStep<TCoord, SortCellView>[] => {
      if (event instanceof StackPlaced) {
        const { at, stack } = placementOf<TCoord>(event);
        stacks.set(keyOf(at), this.toView(stack));
        return [{ kind: 'snap', spaces: [at], cue: 'place' }];
      }
      if (event instanceof RunTransferred) {
        const { from, to, run } = transferOf<TCoord>(event);
        const view = this.toView(run);
        const giver = stackAt(from);
        const receiver = stackAt(to);
        stacks.set(keyOf(from), { colors: giver.colors.slice(0, -view.colors.length) });
        stacks.set(keyOf(to), { colors: [...receiver.colors, ...view.colors] });
        return [
          { kind: 'travel', from, to, view, held: [[from, giver]] },
          { kind: 'bump', spaces: [to], held: [[to, receiver]] },
        ];
      }
      if (event instanceof StackCleared) {
        const at = clearedAt<TCoord>(event);
        const held = [[at, stackAt(at)] as const];
        stacks.set(keyOf(at), FREE);
        return [{ kind: 'wave', spaces: [at], cue: 'stack-cleared', held }];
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

// The cell and the stack of a `StackPlaced` event, as an adapter of the edge reads them (#293, #857).
function placementOf<TCoord>(event: StackPlaced<TCoord>): { at: TCoord; stack: ColorStack } {
  return onlyValue((keep) =>
    event.deliverTo({ receive: (_gameId, _matchId, at, stack) => keep({ at, stack }) }),
  );
}

// The two cells and the run of a `RunTransferred` event (#293, #857).
function transferOf<TCoord>(event: RunTransferred<TCoord>): {
  from: TCoord;
  to: TCoord;
  run: ColorStack;
} {
  return onlyValue((keep) =>
    event.deliverTo({ receive: (_gameId, _matchId, from, to, run) => keep({ from, to, run }) }),
  );
}

// The cell of the cleared stack of a `StackCleared` event (#293).
function clearedAt<TCoord>(event: StackCleared<TCoord>): TCoord {
  return onlyValue<TCoord>((keep) =>
    event.deliverTo({ receive: (_gameId, _matchId, at) => keep(at) }),
  );
}
