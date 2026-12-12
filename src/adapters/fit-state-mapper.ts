import type { GameEvent } from '../domain/engine/events/game-events';
import type { GridTopology } from '../domain/engine/geometry/grid-topology';
import type { Piece } from '../domain/engine/board/piece';
import type { FitView } from '../domain/variants/hexa-fit/fit-state';
import { PieceFitted } from '../domain/variants/hexa-fit/piece-fitted';
import type { PieceId } from '../domain/variants/hexa-fit/piece-id';
import { onlyValue, valueOf } from './delivered';
import type { AnimationStep, StateMapper } from './state-mapper';

// The cell view of Hexa Fit: the text id of the piece that covers the space.
// A free space of the figure has no piece.
export interface FitCellView {
  readonly piece?: string;
}

// One piece of the Fit tray: the text id of the piece and the cells of the piece after each
// rotation step of the topology, from no step up to one step short of the full turn.
// The cells are relative to the origin of the piece. A piece only turns: it never mirrors (C7).
export interface FitTrayPiece<TCoord> {
  readonly piece: string;
  readonly turns: readonly (readonly TCoord[])[];
}

// The payload view of the Fit screen: the pieces of the tray, the text ids of the pieces
// on the figure and the count of the accepted moves.
export interface FitPayloadView<TCoord> {
  readonly tray: readonly FitTrayPiece<TCoord>[];
  readonly placed: readonly string[];
  readonly moves: number;
}

const FREE: FitCellView = Object.freeze({});

// The state mapper of Hexa Fit (classes.md decision 14, issue #175). The game registry of the
// composition root pairs it with `FitCellRenderer`, so both name `FitCellView`.
// It is an adapter of the edge, so it receives the text of a `PieceId`, the data of the
// `FitView` and the number of the `Moves` with the helpers of `delivered.ts`, which call
// `deliverTo()` (rule R-no-delivery-call, issue #408).
// It repeats no rule of the game: the state gives the tray, the placed pieces and the move
// count, and the topology of the figure turns each tray piece. So the screen shows each rotation
// that a place move can take, and it calculates no coordinate.
// `animationOf()` snaps the piece of a `PieceFitted` event into its spaces (#293), as the pieces
// of Lines and Sort snap.
export class FitStateMapper<TCoord> implements StateMapper<
  PieceId,
  FitView<TCoord>,
  FitCellView,
  FitPayloadView<TCoord>
> {
  constructor(private readonly topology: GridTopology<TCoord>) {}

  toView(cell: PieceId): FitCellView {
    return { piece: valueOf(cell) };
  }

  freeView(): FitCellView {
    return FREE;
  }

  // One `snap` of the spaces of each `PieceFitted` event, which plays `place` when it starts
  // (#699). A remove move gives no event, so no step.
  animationOf(events: readonly GameEvent[]): readonly AnimationStep<TCoord, FitCellView>[] {
    return events.flatMap((event): AnimationStep<TCoord, FitCellView>[] =>
      event instanceof PieceFitted
        ? [{ kind: 'snap', spaces: fittedSpaces(event), cue: 'place' }]
        : [],
    );
  }

  // A view that delivers no data, or delivers it twice, throws an Error.
  toPayload(payload: FitView<TCoord>): FitPayloadView<TCoord> {
    return onlyValue<FitPayloadView<TCoord>>((keep) =>
      payload.deliverTo({
        receive: (remaining, placed, moves) =>
          keep({
            tray: remaining.map((piece) => this.trayPiece(piece)),
            placed: placed.map((id) => valueOf(id)),
            moves: valueOf(moves),
          }),
      }),
    );
  }

  // The tray piece at each rotation step of the topology.
  private trayPiece(piece: Piece<PieceId, TCoord>): FitTrayPiece<TCoord> {
    const turns = [...this.topology.fullTurn().shorter()];
    return {
      piece: valueOf(piece.occupant()),
      turns: turns.map((steps) => piece.rotated(steps, this.topology).coveredCoordinates()),
    };
  }
}

// The spaces of a `PieceFitted` event, in the order of the cells of the piece (#293).
function fittedSpaces<TCoord>(event: PieceFitted<TCoord>): readonly TCoord[] {
  return onlyValue<readonly TCoord[]>((keep) =>
    event.deliverTo({ receive: (_gameId, _matchId, spaces) => keep(spaces) }),
  );
}
