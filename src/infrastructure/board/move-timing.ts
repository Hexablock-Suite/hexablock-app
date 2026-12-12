import type { AnimationStep } from '../../adapters/state-mapper';
import { duration } from '../ui/theme';

// The timing of the animation of a move (#293), shared by the motion of the board and by the sound
// of the move, so each sound plays when its step shows. It imports no animation library, so the
// audio manager of the composition root loads none. The durations follow the motion tokens of the
// prototype: a slide and a bump take `dur-fast`, each step of a Sort cascade and the travel of its
// runs (#857) `dur-base`, and the new tile pops in `dur-sign`. The snap takes `dur-fast`, as
// `hx-snap` of the prototype, and the wave keeps the gap of slice 1.
// Source: AI (Claude Code) wrote `holdOf()`, `runOf()`, `lengthOf()` and `startsOf()`. The record
// names no outside source for them (docs/ai-usage-log.md, row of 2026-12-06, #293).

// The snap of a placed piece or stack.
export const SNAP_MS = duration.fast;
// The slide of the tiles of a Merge slide.
export const SLIDE_MS = duration.fast;
// The bump of a stack or a tile: it grows and comes back.
export const BUMP_MS = duration.fast;
// The travel of the run of a Sort transfer, from its stack to the receiving stack (#857).
export const TRAVEL_MS = duration.base;
// The bump or the clear of a Sort cascade: the next transfer or clear waits this long.
export const STEP_MS = duration.base;
// The pop of a new tile.
export const POP_MS = duration.sign;
// The gap between two cleared spaces of a wave, in the order of the list of the step.
export const WAVE_GAP_MS = 40;
// The flash of one cleared space: it grows in and fades out.
export const FLASH_IN_MS = 90;
export const FLASH_OUT_MS = 220;

// How long the step after `step` waits for it. The snap, the slide, a travel and a bump hold the next
// step until they end, so a run lands before its stack bumps, and a cascade plays one transfer after
// the other. A wave holds it for its gaps and one cascade step. A pop holds nothing, so the new tile
// pops in with the bump of the merged tiles. A shake holds nothing: it comes alone.
export function holdOf<TCoord>(step: AnimationStep<TCoord>): number {
  switch (step.kind) {
    case 'snap':
      return SNAP_MS;
    case 'slide':
      return SLIDE_MS;
    case 'travel':
      return TRAVEL_MS;
    case 'bump':
      return STEP_MS;
    case 'wave':
      return Math.max(0, step.spaces.length - 1) * WAVE_GAP_MS + STEP_MS;
    case 'pop':
    case 'shake':
      return 0;
  }
}

// How long `step` moves, from its start to its end. A wave ends with the flash of its last space.
// A shake comes alone with a rejected move, which ends no game, so nothing waits for it.
export function runOf<TCoord>(step: AnimationStep<TCoord>): number {
  switch (step.kind) {
    case 'snap':
      return SNAP_MS;
    case 'slide':
      return SLIDE_MS;
    case 'travel':
      return TRAVEL_MS;
    case 'bump':
      return BUMP_MS;
    case 'pop':
      return POP_MS;
    case 'wave':
      return Math.max(0, step.spaces.length - 1) * WAVE_GAP_MS + FLASH_IN_MS + FLASH_OUT_MS;
    case 'shake':
      return 0;
  }
}

// The time from the answer to the end of the last motion of `steps`, in milliseconds. The result
// sign and the sound of the end of the game wait for it, so they never cover the last move.
export function lengthOf<TCoord>(steps: readonly AnimationStep<TCoord>[]): number {
  const starts = startsOf(steps);
  return steps.reduce((end, step, index) => Math.max(end, (starts[index] ?? 0) + runOf(step)), 0);
}

// The start of each step of `steps`, in milliseconds after the answer, in the order of the list.
export function startsOf<TCoord>(steps: readonly AnimationStep<TCoord>[]): readonly number[] {
  let start = 0;
  return steps.map((step) => {
    const at = start;
    start += holdOf(step);
    return at;
  });
}
