import type { GameEvent } from '../domain/engine/events/game-events';
import type { MergeView } from '../domain/variants/hexa-merge/merge-state';
import type { MergeTile } from '../domain/variants/hexa-merge/merge-tile';
import { TileAdded } from '../domain/variants/hexa-merge/tile-added';
import { TilesSlid } from '../domain/variants/hexa-merge/tiles-slid';
import { onlyValue, valueOf } from './delivered';
import type { AnimationStep, SlideMove, StateMapper } from './state-mapper';

// The cell view of the Merge screen: the number of the tile on the space.
// A free space has no number.
export interface MergeCellView {
  readonly value?: number;
}

// The payload view of the Merge screen: whether a merge of the game has made the target tile.
// The flag stays true after the first time (A3).
export interface MergePayloadView {
  readonly targetReached: boolean;
}

const FREE: MergeCellView = Object.freeze({});

// The state mapper of Hexa Merge (classes.md decision 14, issue #177). The game registry pairs it
// with `MergeCellRenderer`. It repeats no rule: the tile delivers its number, and the view
// of the payload delivers the target flag that the state computed. It is an adapter of the edge,
// so it receives each value with `valueOf()` of `delivered.ts`, which calls `deliverTo()`
// (rule R-no-delivery-call, issue #408). `TCoord` is the coordinate of the spaces of the animation
// steps (#293).
export class MergeStateMapper<TCoord> implements StateMapper<
  MergeTile,
  MergeView,
  MergeCellView,
  MergePayloadView,
  TCoord
> {
  toView(cell: MergeTile): MergeCellView {
    return { value: valueOf(cell) };
  }

  freeView(): MergeCellView {
    return FREE;
  }

  toPayload(payload: MergeView): MergePayloadView {
    return { targetReached: valueOf(payload) };
  }

  // The animation of a slide (#293): the tiles slide to their new spaces, as the `TilesSlid` event
  // gives them. Then the new tile of the `TileAdded` event pops in while the merged tiles bump,
  // as in the prototype: the pop holds no step, so it comes before the bump. It reads each event
  // with `deliverTo()`, so no code compares two boards. Another event gives no step. The bump of
  // the merged tiles plays `tile-merged` when the slide ends (#699): one sound for the slide, also
  // for a slide with several merges.
  animationOf(events: readonly GameEvent[]): readonly AnimationStep<TCoord, MergeCellView>[] {
    const steps: AnimationStep<TCoord, MergeCellView>[] = [];
    const merged: TCoord[] = [];
    for (const event of events) {
      if (event instanceof TilesSlid) {
        const slide = slideOf<TCoord>(event);
        steps.push({ kind: 'slide', moves: slide.moves });
        merged.push(...slide.mergedAt);
      } else if (event instanceof TileAdded) {
        steps.push({ kind: 'pop', spaces: [addedAt<TCoord>(event)] });
      }
    }
    if (merged.length > 0) steps.push({ kind: 'bump', spaces: merged, cue: 'tile-merged' });
    return steps;
  }
}

// The moves and the merge cells of a `TilesSlid` event, as an adapter of the edge reads them (#293).
function slideOf<TCoord>(event: TilesSlid<TCoord>): {
  moves: readonly SlideMove<TCoord>[];
  mergedAt: readonly TCoord[];
} {
  return onlyValue((keep) =>
    event.deliverTo({
      receive: (_gameId, _matchId, moves, mergedAt) =>
        keep({ moves: moves.map(([from, to]) => ({ from, to })), mergedAt }),
    }),
  );
}

// The cell of the new tile of a `TileAdded` event (#293).
function addedAt<TCoord>(event: TileAdded<MergeTile, TCoord>): TCoord {
  return onlyValue<TCoord>((keep) =>
    event.deliverTo({ receive: (_gameId, _matchId, at) => keep(at) }),
  );
}
