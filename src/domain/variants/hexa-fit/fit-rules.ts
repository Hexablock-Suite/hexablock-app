import { Outcome } from '../../engine/events/outcome';
import { Resolution } from '../../engine/turn/resolution';
import { BaseGameRules } from '../../engine/turn/rules';
import { Turns } from '../../engine/geometry/turns';
import { PlaceFitPiece, RemoveFitPiece, RotateFitPiece, type FitMove } from './fit-move';
import type { FitState } from './fit-state';

const NO_TURN = Turns.of(0);

// The rules of Hexa Fit (REQUIREMENTS.md §1, statement §1.2).
// A piece fits only on free cells of the figure. A rotation counts steps of the topology (A5).
// Fit has no resolution step. The game is won when the pieces cover the figure exactly,
// and it has no defeat: `evaluate()` never returns `game-over`.
// Each accepted move adds one to `FitState.moves`: place, rotate and remove (issue #60).
// `playTurn()` applies only a valid move, so a rejected move counts nothing.
// The rules stay generic over `TCoord`, so they run on any topology (classes.md decision 16).
// Each move holds its own check and its own change (classes.md decision 43, issue #244).
// The rules ask the move `isValidOn()` with the state and its photo, and they ask it
// `applyTo()` with the state. They never tell the moves apart by their class.
// The rules ask the photo of the state for its board, and they ask the state
// `placed()` and `remaining()`. They read no field of the board, of a piece or of a move
// (classes.md decisions 43 and 49). They ask the board for its coordinates and its full turn.
export class FitRules<TCoord> extends BaseGameRules<FitMove<TCoord>, FitState<TCoord>> {
  protected isValid(state: FitState<TCoord>, move: FitMove<TCoord>): boolean {
    return knownMove(move).isValidOn(state, state.snapshot());
  }

  // Remove and rotate moves of the placed pieces first, then the place moves of the tray.
  // A place move takes each figure cell as its offset. That covers every placement when
  // the topology adds coordinates and each piece holds its origin, as on hexagons and squares.
  // The generator takes one photo, and each move reads its board to build a placement.
  // The state answers whether the placement fits.
  *validMoves(state: FitState<TCoord>): Iterable<FitMove<TCoord>> {
    const photo = state.snapshot();
    const board = photo.boardCopy();
    const offsets = board.coordinates();
    for (const id of state.placed()) {
      yield new RemoveFitPiece(id);
      for (const steps of board.fullTurn().shorter()) {
        const move = new RotateFitPiece(id, steps);
        // A rotation of no step changes nothing, so it is not a move.
        if (!steps.equals(NO_TURN) && move.isValidOn(state, photo)) yield move;
      }
    }
    for (const piece of state.remaining()) {
      for (const rotation of board.fullTurn().shorter()) {
        for (const at of offsets) {
          const move = new PlaceFitPiece(piece.occupant(), rotation, at);
          if (move.isValidOn(state, photo)) yield move;
        }
      }
    }
  }

  // The move changes the state in place, and the rules return the same state object.
  protected apply(state: FitState<TCoord>, move: FitMove<TCoord>): FitState<TCoord> {
    knownMove(move).applyTo(state);
    state.countMove();
    return state;
  }

  // Fit has no resolution: the move only places, removes or turns a piece.
  protected resolve(_state: FitState<TCoord>): Resolution {
    return Resolution.resolved();
  }

  // A piece goes only on free figure cells, so a full figure is an exact cover.
  protected evaluate(state: FitState<TCoord>): Outcome {
    return state.snapshot().boardCopy().isFull() ? Outcome.victory : Outcome.playing;
  }
}

// A value outside the `FitMove` union reaches the rules only through a cast.
// It has no move operations, so the rules refuse it with a RangeError before they call one.
// The message names the class of the value, so a reader sees what arrived (issue #425).
function knownMove<TCoord>(move: FitMove<TCoord>): FitMove<TCoord> {
  if (typeof move?.isValidOn === 'function' && typeof move.applyTo === 'function') return move;
  throw new RangeError(`Unknown Fit move: ${classNameOf(move)}.`);
}

// The name of the constructor of a value. A value with no named constructor,
// such as `null` or an object with no prototype, gives its type instead.
function classNameOf(value: unknown): string {
  if (value === null) return 'null';
  const maker: unknown = (value as { constructor?: unknown } | undefined)?.constructor;
  if (typeof maker === 'function' && maker.name !== '') return maker.name;
  return typeof value;
}
