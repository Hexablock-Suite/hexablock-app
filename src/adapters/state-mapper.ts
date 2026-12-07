import type { GameEvent } from '../domain/engine/events/game-events';
import type { TextKey } from './texts/text-catalog';

// Strategy (D3, classes.md decision 14, issue #170): turns the plain response of one game
// into the data of its screen. `GamePresenter` holds one mapper and never names a variant.
// The mapper repeats no rule of the game: each value that it maps is a value that the state
// already computed. It picks the words and the steps of the screen from the events, such as the key
// of a message and the kind of an animation step, and no rule of the game reads them.
// `TCell` and `TView` are the cell and the payload of `MoveResult`. `TCellView` is the data
// of one space for the cell renderer of the game, and `TPayloadView` is the data of the payload
// for the screen. The game registry of the composition root pairs the mapper of a game with
// its cell renderer, so both name the same `TCellView` (S3-07 in #151, «Propuesta,
// pendiente del equipo»).
// `TCoord` is the coordinate of the board, for the spaces of the animation steps (#293). A mapper
// with no animation can leave it out.
export interface StateMapper<TCell, TView, TCellView, TPayloadView, TCoord = unknown> {
  // The view of a space that `cell` occupies.
  toView(cell: TCell): TCellView;
  // The view of a free space. A free space has no cell, so the mapper needs no input.
  freeView(): TCellView;
  // The view of the variant payload of the response (#158).
  toPayload(payload: TView): TPayloadView;
  // The key of the text of the message of a move, from the events of its turn, or `undefined`
  // when the move has no message (#189). A game with no move message leaves the method out.
  messageOf?(events: readonly GameEvent[]): TextKey | undefined;
  // Whether the move shakes the screen with its message, from the events of its turn (#294): the
  // combo of 3 lines or more of Hexa Lines. A game with no such move leaves the method out.
  shakesScreen?(events: readonly GameEvent[]): boolean;
  // The steps of the animation of a move, from the events of its turn, in the order of the
  // events (#293). No step compares two boards: each one reads an event. A game with no animation
  // leaves the method out, and its board shows the end of each move at once.
  animationOf?(events: readonly GameEvent[]): readonly AnimationStep<TCoord>[];
}

// One step of the animation of a move (#293). It says what moves and in which order, and the board
// of layer 4 chooses the motion and its timing. `snap`: a placed piece snaps into `spaces`.
// `wave`: the cleared `spaces` go one after the other, in the order of the list. `shake`: the
// board shakes and does not change, after a rejected move. Slice 2 added the steps of Sort and
// Merge: `bump`: the `spaces` grow and come back, for a stack that receives tiles or a merged tile.
// `slide`: each tile slides from its space `from` to its space `to`. `pop`: a new tile pops in
// on each of the `spaces`, with the step after it.
export type AnimationStep<TCoord> =
  | { readonly kind: 'snap'; readonly spaces: readonly TCoord[] }
  | { readonly kind: 'wave'; readonly spaces: readonly TCoord[] }
  | { readonly kind: 'shake' }
  | { readonly kind: 'bump'; readonly spaces: readonly TCoord[] }
  | { readonly kind: 'slide'; readonly moves: readonly SlideMove<TCoord>[] }
  | { readonly kind: 'pop'; readonly spaces: readonly TCoord[] };

// One tile of a `slide` step: it leaves the space `from` and ends on the space `to` (#293).
export interface SlideMove<TCoord> {
  readonly from: TCoord;
  readonly to: TCoord;
}

// The animation of the last answer (#293). Each answer has a new `turn`, so the board ends the
// running animation at once and starts the steps of the new answer. An answer with no step, such
// as an undo, only ends the running animation.
export interface BoardAnimation<TCoord> {
  readonly turn: number;
  readonly steps: readonly AnimationStep<TCoord>[];
}
