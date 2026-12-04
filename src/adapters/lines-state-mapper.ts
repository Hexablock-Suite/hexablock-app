import type { Color } from '../domain/engine/color';
import type { GameEvent } from '../domain/engine/events/game-events';
import { LinesCleared } from '../domain/variants/hexa-lines/lines-cleared';
import type { LinesView } from '../domain/variants/hexa-lines/lines-state';
import { onlyValue, valueOf } from './delivered';
import type { StateMapper } from './state-mapper';
import type { TextKey } from './texts/text-catalog';

export interface LinesCellView {
  readonly color?: string;
}

export interface LinesTrayPiece<TCoord> {
  readonly color: string;
  readonly cells: readonly TCoord[];
}

export interface LinesPayloadView<TCoord> {
  readonly tray: readonly LinesTrayPiece<TCoord>[];
}

const FREE: LinesCellView = Object.freeze({});

// The text of the combo of a placement that clears `lines` lines (#189). One line shows nothing,
// two show «Double!», three «Triple!», and four or more «Incredible!», the steps of the prototype.
function comboText(lines: number): TextKey | undefined {
  if (lines >= 4) return 'play.lines.combo.incredible';
  if (lines === 3) return 'play.lines.combo.triple';
  if (lines === 2) return 'play.lines.combo.double';
  return undefined;
}

export class LinesStateMapper<TCoord> implements StateMapper<
  Color,
  LinesView<TCoord>,
  LinesCellView,
  LinesPayloadView<TCoord>
> {
  toView(cell: Color): LinesCellView {
    return { color: valueOf(cell) };
  }

  freeView(): LinesCellView {
    return FREE;
  }

  // The combo message of a placement (#189). It reads the count of lines of the `LinesCleared`
  // event of the turn, as an adapter of the edge (rule R-no-delivery-call): no code compares two
  // boards. A turn with no cleared line has no such event, so it shows nothing.
  messageOf(events: readonly GameEvent[]): TextKey | undefined {
    const cleared = events.find((event) => event instanceof LinesCleared);
    if (cleared === undefined) return undefined;
    const lines = onlyValue<number>((keep) =>
      (cleared as LinesCleared<TCoord>).deliverTo({
        receive: (_gameId, _matchId, count) => keep(valueOf(count)),
      }),
    );
    return comboText(lines);
  }

  // A view that delivers no data, or delivers it twice, throws an Error (issue #408).
  toPayload(payload: LinesView<TCoord>): LinesPayloadView<TCoord> {
    return onlyValue<LinesPayloadView<TCoord>>((keep) =>
      payload.deliverTo({
        receive: (tray) =>
          keep({
            tray: tray.map((piece) => ({
              color: valueOf(piece.occupant()),
              cells: piece.coveredCoordinates(),
            })),
          }),
      }),
    );
  }
}
