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
// its cell renderer, so both name the same `TCellView` (S3-07 in #151).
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
  // when the move has no message (#189). A game with no move message leaves the method out, and
  // `withDefaultAnswers()` answers `undefined` for it.
  messageOf?(events: readonly GameEvent[]): TextKey | undefined;
  // Whether the move shakes the screen with its message, from the events of its turn (#294): the
  // combo of 3 lines or more of Hexa Lines. A game with no such move leaves the method out, and
  // `withDefaultAnswers()` answers `false` for it.
  shakesScreen?(events: readonly GameEvent[]): boolean;
  // The steps of the animation of a move, from the events of its turn, in the order of the
  // events (#293). No step compares two boards: each one reads an event. `before` gives the view of
  // each space before the move, for a game whose steps hold a view (#857). The mapper plays the events
  // on it, and it never compares it with the board after the move. A game with no animation leaves
  // the method out, and `withDefaultAnswers()` answers no step, so its board shows the end of each
  // move at once.
  animationOf?(
    events: readonly GameEvent[],
    before: readonly (readonly [TCoord, TCellView])[],
  ): readonly AnimationStep<TCoord, TCellView>[];
}

// The mapper of a game with its three optional methods filled in (#707). `GamePresenter` holds this
// type, so it calls no method with `?.` and tests no `undefined`.
export type CompleteStateMapper<TCell, TView, TCellView, TPayloadView, TCoord = unknown> = Required<
  StateMapper<TCell, TView, TCellView, TPayloadView, TCoord>
>;

// The one place that says what a mapper answers when it leaves an optional method out (#707): no
// message, no shake and no step. `GamePresenter` wraps the mapper that it gets with it, so a game
// that leaves a method out still runs, and a new optional method adds its default here. Each
// method calls the method of `mapper`, so a class keeps its `this`.
export function withDefaultAnswers<TCell, TView, TCellView, TPayloadView, TCoord>(
  mapper: StateMapper<TCell, TView, TCellView, TPayloadView, TCoord>,
): CompleteStateMapper<TCell, TView, TCellView, TPayloadView, TCoord> {
  return {
    toView: (cell) => mapper.toView(cell),
    freeView: () => mapper.freeView(),
    toPayload: (payload) => mapper.toPayload(payload),
    messageOf: (events) => mapper.messageOf?.(events),
    shakesScreen: (events) => mapper.shakesScreen?.(events) ?? false,
    animationOf: (events, before) => mapper.animationOf?.(events, before) ?? [],
  };
}

// The sound that a step of the animation plays when it starts (#699). The state mapper of a game
// names it on the step, so one place says what moves and what sounds, and the sound cannot drift
// from the step. The names are a closed set of layer 3. Each one is the name of a sound effect of
// `SoundEffect` in layer 4, which `AudioManager` plays under its one mute. `audio-manager.ts`
// assigns a cue to `SoundEffect`, so a name that the player does not know fails the typecheck.
// `place`: a piece or a stack lands. `lines-cleared`: a wave of Hexa Lines. `tile-merged`: the
// merged tiles of Hexa Merge bump. `stack-cleared`: a stack of Hexa Sort clears.
export type StepCue = 'place' | 'lines-cleared' | 'tile-merged' | 'stack-cleared';

// One step of the animation of a move (#293). It says what moves and in which order, and the board
// of layer 4 chooses the motion and its timing. `snap`: a placed piece snaps into `spaces`.
// `wave`: the cleared `spaces` go one after the other, in the order of the list. `shake`: the
// board shakes and does not change, after a rejected move. Slice 2 added the steps of Sort and
// Merge: `bump`: the `spaces` grow and come back, for a stack that receives tiles or a merged tile.
// `slide`: each tile slides from its space `from` to its space `to`. `pop`: a new tile pops in
// on each of the `spaces`, with the step after it. `travel` (#857): a part of the space `from`, which
// `view` draws, moves onto the space `to`, and the rest of `from` stays. The top run of a Sort stack
// travels so. Each step may carry a `cue` (#699): the sound that plays when the step starts. A step
// with no cue plays no sound.
// A step may also carry `held` (#857): the view that some spaces show until the step starts. The
// board of the answer is the end of the move, so a space that a later step changes keeps its old view
// until that step. A space that several steps hold shows the view of the next one. A space that no
// step holds shows the end of the move from the start. `TCellView` is the view of one space, which
// only the game of the step knows.
export type AnimationStep<TCoord, TCellView = unknown> = {
  readonly cue?: StepCue;
  readonly held?: readonly (readonly [TCoord, TCellView])[];
} & (
  | { readonly kind: 'snap'; readonly spaces: readonly TCoord[] }
  | { readonly kind: 'wave'; readonly spaces: readonly TCoord[] }
  | { readonly kind: 'shake' }
  | { readonly kind: 'bump'; readonly spaces: readonly TCoord[] }
  | { readonly kind: 'slide'; readonly moves: readonly SlideMove<TCoord>[] }
  | { readonly kind: 'pop'; readonly spaces: readonly TCoord[] }
  | {
      readonly kind: 'travel';
      readonly from: TCoord;
      readonly to: TCoord;
      readonly view: TCellView;
    }
);

// One tile of a `slide` step: it leaves the space `from` and ends on the space `to` (#293).
export interface SlideMove<TCoord> {
  readonly from: TCoord;
  readonly to: TCoord;
}

// The animation of the last answer (#293). Each answer has a new `turn`, so the board ends the
// running animation at once and starts the steps of the new answer. An answer with no step, such
// as an undo, only ends the running animation.
export interface BoardAnimation<TCoord, TCellView = unknown> {
  readonly turn: number;
  readonly steps: readonly AnimationStep<TCoord, TCellView>[];
}
