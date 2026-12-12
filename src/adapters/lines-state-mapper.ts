import type { Color } from '../domain/engine/color';
import type { GameEvent } from '../domain/engine/events/game-events';
import { LinesCleared } from '../domain/variants/hexa-lines/lines-cleared';
import type { LinesView } from '../domain/variants/hexa-lines/lines-state';
import { PiecePlaced } from '../domain/variants/hexa-lines/piece-placed';
import { onlyValue, valueOf } from './delivered';
import type { AnimationStep, StateMapper } from './state-mapper';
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

// The count of lines from which the combo shakes the screen (#294, Effects of the prototype). It is
// a choice of the screen, next to the steps of the combo text, and no rule of the game: the score
// and the state of the game never read it.
const SHAKING_LINES = 3;

export class LinesStateMapper<TCoord> implements StateMapper<
  Color,
  LinesView<TCoord>,
  LinesCellView,
  LinesPayloadView<TCoord>,
  TCoord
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
    const lines = clearedLines<TCoord>(events);
    return lines === undefined ? undefined : comboText(lines);
  }

  // A placement that clears 3 lines or more shakes the screen with its combo text, as the effects
  // of the team prototype do (#294). It reads the same count as `messageOf()`.
  shakesScreen(events: readonly GameEvent[]): boolean {
    return (clearedLines<TCoord>(events) ?? 0) >= SHAKING_LINES;
  }

  // The animation of a placement (#293): the placed piece snaps into the spaces of its
  // `PiecePlaced` event, then the cells of its `LinesCleared` event go in a wave, in the order
  // in which the rules found the lines. It reads each event with `deliverTo()`, so no code
  // compares two boards. Another event gives no step. The snap plays `place` and the wave plays
  // `lines-cleared` when it starts (#699).
  animationOf(events: readonly GameEvent[]): readonly AnimationStep<TCoord, LinesCellView>[] {
    return events.flatMap((event): AnimationStep<TCoord, LinesCellView>[] => {
      if (event instanceof PiecePlaced) {
        return [{ kind: 'snap', spaces: placedSpaces(event), cue: 'place' }];
      }
      if (event instanceof LinesCleared) {
        return [{ kind: 'wave', spaces: clearedCells(event), cue: 'lines-cleared' }];
      }
      return [];
    });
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

// The spaces of a `PiecePlaced` event, as an adapter of the edge reads them (#293).
function placedSpaces<TCoord>(event: PiecePlaced<TCoord>): readonly TCoord[] {
  return onlyValue<readonly TCoord[]>((keep) =>
    event.deliverTo({ receive: (_gameId, _matchId, spaces) => keep(spaces) }),
  );
}

// The count of lines of the `LinesCleared` event of a turn, or `undefined` when the turn cleared
// no line and so has no such event (#189).
function clearedLines<TCoord>(events: readonly GameEvent[]): number | undefined {
  const cleared = events.find((event) => event instanceof LinesCleared);
  if (cleared === undefined) return undefined;
  return onlyValue<number>((keep) =>
    (cleared as LinesCleared<TCoord>).deliverTo({
      receive: (_gameId, _matchId, count) => keep(valueOf(count)),
    }),
  );
}

// The cleared cells of a `LinesCleared` event, in the order of the wave (#293).
function clearedCells<TCoord>(event: LinesCleared<TCoord>): readonly TCoord[] {
  return onlyValue<readonly TCoord[]>((keep) =>
    event.deliverTo({ receive: (_gameId, _matchId, _lines, cells) => keep(cells) }),
  );
}
