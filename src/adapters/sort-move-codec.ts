import type { GeometryFactory } from '../domain/engine/geometry/geometry-factory';
import { PlaceStack } from '../domain/variants/hexa-sort/place-stack';
import { TraySlot } from '../domain/variants/hexa-sort/tray-slot';
import { onlyValue, valueOf, type Delivers } from './delivered';
import type { MoveCodec } from './move-codec';
import { isObject, numberIn } from './saved-json';

const INVALID = 'The saved data names no move of Hexa Sort.';

// The move codec of Hexa Sort (#531): the index of the tray slot and the values of the cell, as
// `{"slot":0,"at":[1,2]}`. The geometry of the board figure builds the cell again, so one codec
// serves every figure.
export class SortMoveCodec<TCoord> implements MoveCodec<PlaceStack<TCoord>> {
  // The version of the saved record of Hexa Sort (#705). Raise it with a change that makes an old
  // saved game of this game replay to another board.
  readonly version = 3;

  constructor(private readonly geometry: GeometryFactory<TCoord>) {}

  toData(move: PlaceStack<TCoord>): unknown {
    return onlyValue<unknown>((keep) =>
      move.deliverTo({
        // Each coordinate of a geometry delivers its values.
        receive: (slot, at) =>
          keep({ slot: valueOf(slot), at: valueOf(at as Delivers<readonly number[]>) }),
      }),
    );
  }

  toMove(data: unknown): PlaceStack<TCoord> {
    if (!isObject(data) || !Array.isArray(data.at)) throw new RangeError(INVALID);
    const values: unknown[] = data.at;
    if (!values.every((value) => typeof value === 'number')) throw new RangeError(INVALID);
    const at = this.geometry.createCoord(values);
    return PlaceStack.on(TraySlot.of(numberIn(data, 'slot', INVALID)), at);
  }
}
