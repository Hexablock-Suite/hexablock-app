import type { GeometryFactory } from '../domain/engine/geometry/geometry-factory';
import { PlacePiece } from '../domain/variants/hexa-lines/place-piece';
import { TrayPosition } from '../domain/variants/hexa-lines/tray-position';
import { onlyValue, valueOf, type Delivers } from './delivered';
import type { MoveCodec } from './move-codec';
import { isObject, numberIn } from './saved-json';

const INVALID = 'The saved data names no move of Hexa Lines.';

// The move codec of Hexa Lines (#530): the index of the tray position and the values of the
// offset, as `{"tray":0,"at":[1,2]}`. The geometry of the board figure builds the offset again,
// so one codec serves every figure. The offset is the offset of the domain move, so the codec
// applies no step of the figure.
export class LinesMoveCodec<TCoord> implements MoveCodec<PlacePiece<TCoord>> {
  // The version of the saved record of Hexa Lines (#705). Raise it with a change that makes an old
  // saved game of this game replay to another board.
  readonly version = 3;

  constructor(private readonly geometry: GeometryFactory<TCoord>) {}

  toData(move: PlacePiece<TCoord>): unknown {
    return onlyValue<unknown>((keep) =>
      move.deliverTo({
        // Each coordinate of a geometry delivers its values.
        receive: (position, at) =>
          keep({ tray: valueOf(position), at: valueOf(at as Delivers<readonly number[]>) }),
      }),
    );
  }

  toMove(data: unknown): PlacePiece<TCoord> {
    if (!isObject(data) || !Array.isArray(data.at)) throw new RangeError(INVALID);
    const values: unknown[] = data.at;
    if (!values.every((value) => typeof value === 'number')) throw new RangeError(INVALID);
    const at = this.geometry.createCoord(values);
    return new PlacePiece(TrayPosition.of(numberIn(data, 'tray', INVALID)), at);
  }
}
