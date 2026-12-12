import { HexGeometry } from '../../../src/domain/engine/geometry/hex-geometry';
import type { HexCoord } from '../../../src/domain/engine/geometry/hex-topology';
import { Turns } from '../../../src/domain/engine/geometry/turns';
import {
  PlaceFitPiece,
  RemoveFitPiece,
  type FitMove,
} from '../../../src/domain/variants/hexa-fit/fit-move';
import { PieceId } from '../../../src/domain/variants/hexa-fit/piece-id';
import { PlacePiece } from '../../../src/domain/variants/hexa-lines/place-piece';
import { TrayPosition } from '../../../src/domain/variants/hexa-lines/tray-position';
import { fakeCell } from '../engine/fake-cell';
import type { FakeMove } from '../engine/fake-game';
import { square } from '../engine/square-topology';
import { A, B, C } from '../variants/hexa-fit/fit-game';
import { placeFrom } from '../variants/hexa-sort/sort-game';
import { pieceIdOf } from './move-fit-mother';

// Moves of the game use case tests (issue #495).
export const GameMoveMother = {
  // The first move of the witness of `fit-01`.
  firstOfFit01: (): FitMove<HexCoord> =>
    new PlaceFitPiece(PieceId.of('a'), Turns.of(0), new HexGeometry().createCoord([0, 0])),
  // A domino of a square Fit level, not turned, at the column `col` of the first row.
  fitDomino: (piece: PieceId | string, col: number) =>
    new PlaceFitPiece(pieceIdOf(piece), Turns.of(0), square(col, 0)),
  // The three dominoes of the row of six cells, from the left to the right.
  placeA: () => new PlaceFitPiece(A, Turns.of(0), square(0, 0)),
  placeB: () => new PlaceFitPiece(B, Turns.of(0), square(2, 0)),
  placeC: () => new PlaceFitPiece(C, Turns.of(0), square(4, 0)),
  // Takes the domino A off the row, which the rules accept while A is placed and the game plays.
  removeA: () => new RemoveFitPiece(A),
  // The piece at the tray position `position` of a Lines game, at one square. By default it is the
  // first piece of the tray.
  linesPlacement: (col: number, row: number, position = 0) =>
    new PlacePiece(TrayPosition.of(position), square(col, row)),
  // The stack of the tray slot `slot` of a Sort game, at the column `col` of the first row.
  sortPlacement: (slot: number, col: number) => placeFrom(slot, col),
  // A move of the fake game of the engine tests.
  fake: (): FakeMove => ({ at: square(0, 0), cell: fakeCell(1) }),
};
