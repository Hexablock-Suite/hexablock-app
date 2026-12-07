import type { GeometryFactory } from '../domain/engine/geometry/geometry-factory';
import { Turns } from '../domain/engine/geometry/turns';
import {
  PlaceFitPiece,
  RemoveFitPiece,
  RotateFitPiece,
  type FitMove,
} from '../domain/variants/hexa-fit/fit-move';
import { PieceId } from '../domain/variants/hexa-fit/piece-id';
import { onlyValue, valueOf, type Delivers } from './delivered';
import type { MoveCodec } from './move-codec';
import { isObject, numberIn, type JsonObject } from './saved-json';

const INVALID = 'The saved data names no move of Hexa Fit.';

// The move codec of Hexa Fit (#531): `{"place":"a","turns":1,"at":[2,0]}`, `{"remove":"a"}` or
// `{"turn":"a","steps":1}`. Each move says its own kind to the receiver, so the codec asks for no
// class. The geometry of the board figure builds the offset again, so one codec serves every
// figure.
export class FitMoveCodec<TCoord> implements MoveCodec<FitMove<TCoord>> {
  // The version of the saved record of Hexa Fit (#705). Raise it with a change that makes an old
  // saved game of this game replay to another board.
  readonly version = 3;

  constructor(private readonly geometry: GeometryFactory<TCoord>) {}

  toData(move: FitMove<TCoord>): unknown {
    return onlyValue<unknown>((keep) =>
      move.deliverTo<TCoord>({
        // Each coordinate of a geometry delivers its values.
        receivePlace: (piece, rotation, at) =>
          keep({
            place: valueOf(piece),
            turns: valueOf(rotation),
            at: valueOf(at as Delivers<readonly number[]>),
          }),
        receiveRemove: (piece) => keep({ remove: valueOf(piece) }),
        receiveTurn: (piece, steps) => keep({ turn: valueOf(piece), steps: valueOf(steps) }),
      }),
    );
  }

  toMove(data: unknown): FitMove<TCoord> {
    if (!isObject(data)) throw new RangeError(INVALID);
    if (data.remove !== undefined) return new RemoveFitPiece(pieceIn(data, 'remove'));
    if (data.turn !== undefined) {
      return new RotateFitPiece(pieceIn(data, 'turn'), Turns.of(numberIn(data, 'steps', INVALID)));
    }
    const piece = pieceIn(data, 'place');
    const turns = Turns.of(numberIn(data, 'turns', INVALID));
    return new PlaceFitPiece(piece, turns, coordIn(data, this.geometry));
  }
}

// The piece of the field `name`.
function pieceIn(data: JsonObject, name: string): PieceId {
  const piece = data[name];
  if (typeof piece !== 'string') throw new RangeError(INVALID);
  return PieceId.of(piece);
}

function coordIn<TCoord>(data: JsonObject, geometry: GeometryFactory<TCoord>): TCoord {
  const values = data.at;
  if (!Array.isArray(values) || !values.every((value) => typeof value === 'number')) {
    throw new RangeError(INVALID);
  }
  return geometry.createCoord(values);
}
