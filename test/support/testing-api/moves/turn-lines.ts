import { GameEnded, type GameEvent } from '../../../../src/domain/engine/events/game-events';
import type { CoordKey } from '../../../../src/domain/engine/geometry/coord-key';
import { PieceFitted } from '../../../../src/domain/variants/hexa-fit/piece-fitted';
import { TileAdded } from '../../../../src/domain/variants/hexa-merge/tile-added';
import { TileMerged } from '../../../../src/domain/variants/hexa-merge/tile-merged';
import type { MergeTile } from '../../../../src/domain/variants/hexa-merge/merge-tile';
import { TilesSlid } from '../../../../src/domain/variants/hexa-merge/tiles-slid';
import { RunTransferred } from '../../../../src/domain/variants/hexa-sort/run-transferred';
import { StackCleared } from '../../../../src/domain/variants/hexa-sort/stack-cleared';
import { StackPlaced } from '../../../../src/domain/variants/hexa-sort/stack-placed';
import { delivered } from '../../engine/value-receiver';
import { names } from '../../variants/hexa-sort/sort-game';

// Reads the events of a Hexa Fit, Hexa Sort or Hexa Merge turn as a listener of the edge does, one line for
// each event, in the order of the turn (#293). It exists only in test/. A test may ask the class
// of an event. Production code never does (issue #233). `keyOf` gives the key of a cell.

type KeyOf<TCoord> = (at: TCoord) => CoordKey;

// The one value that `deliver` gives to its receiver. A delivery that gives no value, or more
// than one value, throws.
function once<T>(deliver: (keep: (value: T) => void) => void): T {
  const kept: T[] = [];
  deliver((value) => kept.push(value));
  if (kept.length !== 1) throw new Error(`The event delivered its data ${kept.length} times.`);
  return kept[0] as T;
}

// The line of one event of the turn.
function lineOf<TCoord>(event: GameEvent, keyOf: KeyOf<TCoord>): string {
  const key = (at: TCoord) => delivered(keyOf(at));
  if (event instanceof StackPlaced) {
    return once<string>((keep) =>
      (event as StackPlaced<TCoord>).deliverTo({
        receive: (_gameId, _matchId, at, stack) =>
          keep(`placed ${names(stack).join(' ')} on ${key(at)}`),
      }),
    );
  }
  if (event instanceof RunTransferred) {
    return once<string>((keep) =>
      (event as RunTransferred<TCoord>).deliverTo({
        receive: (_gameId, _matchId, from, to, run) =>
          keep(`run of ${names(run).join(' ')} from ${key(from)} to ${key(to)}`),
      }),
    );
  }
  if (event instanceof StackCleared) {
    return once<string>((keep) =>
      (event as StackCleared<TCoord>).deliverTo({
        receive: (_gameId, _matchId, at) => keep(`cleared on ${key(at)}`),
      }),
    );
  }
  if (event instanceof TilesSlid) {
    return once<string>((keep) =>
      (event as TilesSlid<TCoord>).deliverTo({
        receive: (_gameId, _matchId, moves, mergedAt) =>
          keep(
            `slid ${moves.map(([from, to]) => `${key(from)}>${key(to)}`).join(' ')}` +
              ` merged on ${mergedAt.map(key).join(' ')}`,
          ),
      }),
    );
  }
  if (event instanceof TileMerged) {
    return once<string>((keep) =>
      (event as TileMerged<MergeTile>).deliverTo({
        receive: (_gameId, _matchId, tile) => keep(`made ${delivered(tile)}`),
      }),
    );
  }
  if (event instanceof TileAdded) {
    return once<string>((keep) =>
      (event as TileAdded<MergeTile, TCoord>).deliverTo({
        receive: (_gameId, _matchId, at, tile) => keep(`added ${delivered(tile)} on ${key(at)}`),
      }),
    );
  }
  if (event instanceof PieceFitted) {
    return once<string>((keep) =>
      (event as PieceFitted<TCoord>).deliverTo({
        receive: (_gameId, _matchId, spaces) => keep(`fitted on ${spaces.map(key).join(' ')}`),
      }),
    );
  }
  if (event instanceof GameEnded) return 'game ended';
  return `other event ${event.constructor.name}`;
}

// One line for each event of `events`, in their order.
export function turnLinesOf<TCoord>(
  events: readonly GameEvent[],
  keyOf: KeyOf<TCoord>,
): readonly string[] {
  return events.map((event) => lineOf(event, keyOf));
}
