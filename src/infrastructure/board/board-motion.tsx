import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  cancelAnimation,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { type BoardLayout, cellBoxOf, type ScreenPoint } from '../../adapters/board/board-layout';
import type { BoardAnimation } from '../../adapters/state-mapper';
import { useReducedMotion } from '../reduced-motion';
import { easeBounce, easeOut } from '../ui/motion';
import { palette } from '../ui/theme';
import type { BoardMotion } from './board-view';
import type { CellRenderer } from './cell-renderer';
import { MoveEffects } from './move-effects';
import {
  BUMP_MS,
  FLASH_IN_MS,
  FLASH_OUT_MS,
  lengthOf,
  POP_MS,
  SLIDE_MS,
  SNAP_MS,
  startsOf,
  TRAVEL_MS,
  WAVE_GAP_MS,
} from './move-timing';
import { HeldDrawings, type TravelingRun, TravelingRuns } from './run-travel';

// The motion of the board of the game screen (#293). Layer 3 gives the steps of a move, what moves
// and in which order, and this file chooses the motion and its timing. A new turn of the animation
// ends the running motion at once: each value goes back to its rest, the end of the move, and only
// then the steps of the new turn start. With reduced motion on, nothing starts, so the board shows
// the end of each move with no motion. Since #291 a red preview of a drag shakes as a rejected move
// does, and with reduced motion on it shows its color with no shake. Only the game stage loads this
// file, so the tray previews
// of the move controls and the tests of the composition root load no animation library.
// Slice 2 of #293 plays the steps of Sort and Merge: the bump of a stack that receives tiles or of
// a merged tile, the slide of the Merge tiles and the pop of the new tile. `move-timing.ts` gives
// the start of each step, which the sound of the move shares. The board shows the end of the move,
// so a sliding tile starts from the place of its old space and a new tile starts from nothing.
// Since #857 the run of a Sort transfer travels over the board to the receiving stack. A step can
// hold the view of a space until it starts, so each stack of the cascade changes when its run leaves
// or lands, or when it clears (`run-travel.tsx`).
// Since #825 the tiles of Merge also follow the finger during a swipe: the swipe area moves a
// `BoardPull` on the UI thread, and each tile adds it to its own motion, with no new render.

// The shake of a rejected move: the offsets of the board, each one after `SHAKE_STEP_MS`.
const SHAKE_OFFSETS = [-8, 8, -6, 6, -3, 0];
const SHAKE_STEP_MS = 45;

// The bump of a stack or a tile grows it to this scale and back (`hx-bump` of the prototype).
const BUMP_SCALE = 1.22;
// The new tile turns from this angle, in degrees, as it pops in (`hx-pop` of the prototype).
const POP_TURN_DEG = -30;
// A placed piece drops from this height, in points, and this scale into its space (`hx-snap`).
const SNAP_LIFT = -18;
const SNAP_SCALE = 1.12;
// The arc of a run that travels rises by this share of the size of a cell (#857).
const TRAVEL_LIFT = 0.4;

// The motion of one space in one turn, each part after its delay from the answer: a snap of a
// placed piece, a flash of a cleared space, a slide from the offset `slideFrom` of its old space,
// a pop of a new tile and the bumps of a stack that receives tiles. A space can have several parts,
// for example the snap of the placed piece and the flash of the line it filled.
interface SpaceMotion {
  readonly snap?: boolean;
  readonly flashDelayMs?: number;
  readonly slideFrom?: { readonly x: number; readonly y: number; readonly delayMs: number };
  readonly popDelayMs?: number;
  readonly bumpDelaysMs?: readonly number[];
}

// The motion of each space of `animation`, by the key that `keyOf` gives to a coordinate.
// Each step starts when `startsOf()` says, so the steps keep their order. `centerOf` gives the
// center of a space, for the offset of a slide.
// Source: AI (Claude Code) wrote this scheduling of the steps, `playScale()` and `stoneColors()`.
// The values of the bump, the pop and the snap come from the keyframes `hx-bump`, `hx-pop` and
// `hx-snap` of the team prototype. The record names no other outside source
// (docs/ai-usage-log.md, rows of 2026-12-05, #293, and of 2026-12-06, #293 and #294).
function spaceMotionsOf<TCoord>(
  animation: BoardAnimation<TCoord> | undefined,
  keyOf: (at: TCoord) => string,
  centerOf: (at: TCoord) => ScreenPoint,
): ReadonlyMap<string, SpaceMotion> {
  const motions = new Map<string, SpaceMotion>();
  const add = (at: TCoord, part: (motion: SpaceMotion) => SpaceMotion) =>
    motions.set(keyOf(at), part(motions.get(keyOf(at)) ?? {}));
  const steps = animation?.steps ?? [];
  const starts = startsOf(steps);
  steps.forEach((step, index) => {
    const start = starts[index] ?? 0;
    if (step.kind === 'snap') {
      for (const at of step.spaces) add(at, (motion) => ({ ...motion, snap: true }));
    } else if (step.kind === 'wave') {
      step.spaces.forEach((at, order) =>
        add(at, (motion) => ({ ...motion, flashDelayMs: start + order * WAVE_GAP_MS })),
      );
    } else if (step.kind === 'bump') {
      for (const at of step.spaces) {
        add(at, (motion) => ({ ...motion, bumpDelaysMs: [...(motion.bumpDelaysMs ?? []), start] }));
      }
    } else if (step.kind === 'pop') {
      for (const at of step.spaces) add(at, (motion) => ({ ...motion, popDelayMs: start }));
    } else if (step.kind === 'slide') {
      // A merged tile has two moves to its space: it slides from the first one.
      for (const { from, to } of step.moves) {
        const [old, now] = [centerOf(from), centerOf(to)];
        add(to, (motion) =>
          motion.slideFrom === undefined
            ? { ...motion, slideFrom: { x: old.x - now.x, y: old.y - now.y, delayMs: start } }
            : motion,
        );
      }
    }
  });
  return motions;
}

// The views that the steps of `animation` hold on each space until they start, in the order of the
// steps, by the key of the space (#857).
function heldViewsOf<TCoord, TCellView>(
  animation: BoardAnimation<TCoord, TCellView> | undefined,
  keyOf: (at: TCoord) => string,
): ReadonlyMap<string, readonly { readonly view: TCellView; readonly untilMs: number }[]> {
  const views = new Map<string, { view: TCellView; untilMs: number }[]>();
  const steps = animation?.steps ?? [];
  const starts = startsOf(steps);
  steps.forEach(({ held = [] }, index) => {
    for (const [at, view] of held) {
      const key = keyOf(at);
      views.set(key, [...(views.get(key) ?? []), { view, untilMs: starts[index] ?? 0 }]);
    }
  });
  return views;
}

// The runs that travel in `animation` (#857). `drawOn` draws a run on its receiving space. `held`
// gives the stack that the run leaves and the stack that it lands on, and the cell renderer says with
// `restsOf` where the run lies on each one. With no `restsOf`, the run goes from center to center.
function travelingRunsOf<TCoord, TCellView>(
  animation: BoardAnimation<TCoord, TCellView> | undefined,
  layout: BoardLayout<TCoord>,
  drawOn: (at: TCoord, cell: TCellView) => ReactNode,
  viewUntil: (at: TCoord, ms: number) => TCellView | undefined,
  restsOf: CellRenderer<TCellView>['restsOf'],
): readonly TravelingRun[] {
  const steps = animation?.steps ?? [];
  const starts = startsOf(steps);
  return steps.flatMap((step, index) => {
    if (step.kind !== 'travel') return [];
    const { from, to, view } = step;
    const [old, now] = [layout.centerOf(from), layout.centerOf(to)];
    const startMs = starts[index] ?? 0;
    const giver = viewUntil(from, startMs);
    const receiver = viewUntil(to, startMs + TRAVEL_MS);
    const [leaves = 0, rest = 0] =
      giver === undefined || receiver === undefined
        ? []
        : (restsOf?.(view, giver, receiver, cellBoxOf(layout, to).shape) ?? []);
    return {
      drawing: drawOn(to, view),
      back: { x: old.x - now.x, y: old.y - now.y + leaves },
      rest,
      startMs,
      lift: TRAVEL_LIFT * layout.cellSize(),
    };
  });
}

// How far a swipe pulls the tiles of the board from their spaces, in points (#825). The swipe area
// of `swipe-area.tsx` writes it on the UI thread.
export interface BoardPull {
  readonly x: SharedValue<number>;
  readonly y: SharedValue<number>;
}

// The pull of a swipe and the cells that follow it, which the cell renderer names.
export interface PullSource<TCellView> {
  readonly pull: BoardPull;
  readonly follows?: (cell: TCellView) => boolean;
}

// What the score effects of a move need (#294): the cells of the board now, the color of the stone
// of a cell, which the cell renderer gives, and the points of the move.
export interface EffectsSource<TCoord, TCellView> {
  readonly cells: readonly (readonly [TCoord, TCellView])[];
  readonly colorOf?: (cell: TCellView) => string | undefined;
  readonly points?: number;
}

// The motion of a board of the layout `layout` for `animation`, the animation of the last answer.
// It reads the reduced-motion setting of the system from its one reader (#714). With `swipe`, the
// cells that follow a swipe move with its pull (#825). `restsOf` of the cell renderer puts a run that
// travels on top of its stacks (#857). With `effects`, it also draws the score
// effects of the move over the board (#294): the pieces of each cleared space take the color of
// the stone that stood there in the turn before, because the board shows the end of the move, and
// a space that was free then, such as the placed piece of Hexa Lines, takes the color of a placed
// space that stays. With reduced motion on, it draws no effect, holds no view and moves no run.
export function useBoardMotion<TCoord, TCellView = unknown>(
  animation: BoardAnimation<TCoord, TCellView> | undefined,
  layout: BoardLayout<TCoord>,
  effects?: EffectsSource<TCoord, TCellView>,
  swipe?: PullSource<TCellView>,
  restsOf?: CellRenderer<TCellView>['restsOf'],
): BoardMotion<TCoord, TCellView> {
  const reduced = useReducedMotion();
  const turn = animation?.turn ?? 0;
  const keyOf = (at: TCoord) => {
    const center = layout.centerOf(at);
    return `${center.x},${center.y}`;
  };
  const motions = spaceMotionsOf(animation, keyOf, (at) => layout.centerOf(at));
  const held = heldViewsOf(animation, keyOf);
  const lengthMs = lengthOf(animation?.steps ?? []);
  const before = useCellsBefore(turn, effects?.cells ?? []);
  const colorOf = stoneColors(animation, keyOf, before, effects);
  const pulled = new Set(
    effects?.cells.flatMap(([at, cell]) => (swipe?.follows?.(cell) === true ? [keyOf(at)] : [])),
  );
  return {
    effects:
      effects === undefined || reduced || animation === undefined
        ? undefined
        : (spotOf) => (
            <MoveEffects
              turn={turn}
              steps={animation.steps}
              points={effects.points}
              spotOf={spotOf}
              colorOf={colorOf}
            />
          ),
    board: (children) => (
      <ShakingBoard turn={turn} shake={shakes(animation)} reduced={reduced}>
        {children}
      </ShakingBoard>
    ),
    space: (at, size, cell, draw) => {
      const views = reduced ? undefined : held.get(keyOf(at));
      return (
        <MovingSpace
          turn={turn}
          motion={motions.get(keyOf(at))}
          reduced={reduced}
          size={size}
          pull={pulled.has(keyOf(at)) ? swipe?.pull : undefined}
        >
          {views === undefined ? (
            draw(cell)
          ) : (
            <HeldDrawings
              key={turn}
              lengthMs={lengthMs}
              held={views.map(({ view, untilMs }) => ({ untilMs, drawing: draw(view) }))}
            >
              {draw(cell)}
            </HeldDrawings>
          )}
        </MovingSpace>
      );
    },
    travels: (drawOn) => {
      const viewUntil = (at: TCoord, ms: number) =>
        held.get(keyOf(at))?.find(({ untilMs }) => untilMs === ms)?.view;
      const runs = reduced ? [] : travelingRunsOf(animation, layout, drawOn, viewUntil, restsOf);
      return runs.length === 0 ? null : (
        <TravelingRuns key={turn} lengthMs={lengthMs} runs={runs} />
      );
    },
    // A sliding tile passes over the spaces between its old and its new space, and a tile that a
    // swipe pulls over the free spaces around it.
    raised: (at) => {
      if (reduced) return 0;
      if (motions.get(keyOf(at))?.slideFrom !== undefined) return 2;
      return pulled.has(keyOf(at)) ? 1 : 0;
    },
    preview: (previewTurn, fits, children) => (
      <ShakingBoard turn={previewTurn} shake={!fits} reduced={reduced}>
        {children}
      </ShakingBoard>
    ),
  };
}

// The cells of the board in the turn before `turn`. Each new answer has a new turn, so the cells
// of the last turn are the board before the move. It keeps them as state of the render.
function useCellsBefore<TCoord, TCellView>(
  turn: number,
  cells: readonly (readonly [TCoord, TCellView])[],
): readonly (readonly [TCoord, TCellView])[] {
  const [kept, setKept] = useState({ turn, cells, before: cells });
  if (kept.turn !== turn) {
    setKept({ turn, cells, before: kept.cells });
    return kept.cells;
  }
  return kept.before;
}

// The color of the stone of each space before the move. A space that was free takes the color of
// a placed space of the move that still holds its stone, or none, so its pieces take the colors of
// the prototype in turn.
function stoneColors<TCoord, TCellView>(
  animation: BoardAnimation<TCoord> | undefined,
  keyOf: (at: TCoord) => string,
  before: readonly (readonly [TCoord, TCellView])[],
  effects: EffectsSource<TCoord, TCellView> | undefined,
): (at: TCoord) => string | undefined {
  const paint = effects?.colorOf;
  if (effects === undefined || paint === undefined) return () => undefined;
  const colors = new Map(before.map(([at, cell]) => [keyOf(at), paint(cell)]));
  const now = new Map(effects.cells.map(([at, cell]) => [keyOf(at), paint(cell)]));
  const placed = animation?.steps
    .flatMap((step) => (step.kind === 'snap' ? step.spaces : []))
    .map((at) => now.get(keyOf(at)))
    .find((color) => color !== undefined);
  return (at) => colors.get(keyOf(at)) ?? placed;
}

// Whether `animation` shakes the board.
function shakes<TCoord>(animation: BoardAnimation<TCoord> | undefined): boolean {
  return animation?.steps.some((step) => step.kind === 'shake') ?? false;
}

// The board that shakes in the turn `turn` when `shake` is true.
function ShakingBoard({
  turn,
  shake,
  reduced,
  children,
}: {
  readonly turn: number;
  readonly shake: boolean;
  readonly reduced: boolean;
  readonly children: ReactNode;
}) {
  const offset = useSharedValue(0);
  useEffect(() => {
    cancelAnimation(offset);
    offset.value = 0;
    if (reduced || !shake) return;
    offset.value = withSequence(
      ...SHAKE_OFFSETS.map((x) => withTiming(x, { duration: SHAKE_STEP_MS })),
    );
  }, [turn, shake, reduced, offset]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: offset.value }],
  }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

// One space of the board with its motion in the turn `turn`. `size` is the side of its box.
// `pull` moves the drawing of the space with a swipe, on top of that motion.
// Each turn starts from the rest of each value, the end of the move, and then plays the parts of
// `motion`. The effect reads the motion through its key, so a new render of the same turn does not
// start it again.
function MovingSpace({
  turn,
  motion,
  reduced,
  size,
  pull,
  children,
}: {
  readonly turn: number;
  readonly motion: SpaceMotion | undefined;
  readonly reduced: boolean;
  readonly size: number;
  readonly pull: BoardPull | undefined;
  readonly children: ReactNode;
}) {
  const scale = useSharedValue(1);
  const turnDeg = useSharedValue(0);
  const shiftX = useSharedValue(0);
  const shiftY = useSharedValue(0);
  const flash = useSharedValue(0);
  const motionKey = JSON.stringify(motion ?? {});
  useEffect(() => {
    const parts: SpaceMotion = JSON.parse(motionKey) as SpaceMotion;
    for (const value of [scale, turnDeg, shiftX, shiftY, flash]) cancelAnimation(value);
    scale.value = 1;
    turnDeg.value = 0;
    shiftX.value = 0;
    shiftY.value = 0;
    flash.value = 0;
    if (reduced) return;
    playScale(scale, parts);
    if (parts.popDelayMs !== undefined) {
      turnDeg.value = POP_TURN_DEG;
      turnDeg.value = withDelay(
        parts.popDelayMs,
        withTiming(0, { duration: POP_MS, easing: easeBounce }),
      );
    }
    if (parts.snap === true) {
      shiftY.value = SNAP_LIFT;
      shiftY.value = withTiming(0, { duration: SNAP_MS, easing: easeBounce });
    }
    const slide = parts.slideFrom;
    if (slide !== undefined) {
      shiftX.value = slide.x;
      shiftY.value = slide.y;
      const glide = { duration: SLIDE_MS, easing: easeOut };
      shiftX.value = withDelay(slide.delayMs, withTiming(0, glide));
      shiftY.value = withDelay(slide.delayMs, withTiming(0, glide));
    }
    if (parts.flashDelayMs !== undefined) {
      flash.value = withDelay(
        parts.flashDelayMs,
        withSequence(
          withTiming(1, { duration: FLASH_IN_MS }),
          withTiming(0, { duration: FLASH_OUT_MS }),
        ),
      );
    }
  }, [turn, motionKey, reduced, scale, turnDeg, shiftX, shiftY, flash]);
  const stone = useAnimatedStyle(() => ({
    transform: [
      { translateX: shiftX.value + (pull?.x.value ?? 0) },
      { translateY: shiftY.value + (pull?.y.value ?? 0) },
      { scale: scale.value },
      { rotate: `${turnDeg.value}deg` },
    ],
  }));
  const glow = useAnimatedStyle(() => ({
    opacity: flash.value,
    transform: [{ scale: 0.7 + 0.5 * flash.value }],
  }));
  return (
    <>
      <Animated.View style={[styles.fill, stone]}>{children}</Animated.View>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.glow,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            left: 0,
            top: 0,
          },
          glow,
        ]}
      />
    </>
  );
}

// Plays the scale of the parts of one space, one after the other: the snap of a placed piece
// shrinks it from `SNAP_SCALE` with a bounce, the pop of a new tile grows it from nothing, and each
// bump grows it to `BUMP_SCALE` and back. A part that would start before the end of the part
// before it waits for that end.
function playScale(scale: SharedValue<number>, parts: SpaceMotion): void {
  const sequence = [];
  let at = 0;
  if (parts.snap === true) {
    scale.value = SNAP_SCALE;
    sequence.push(withTiming(1, { duration: SNAP_MS, easing: easeBounce }));
    at = SNAP_MS;
  }
  if (parts.popDelayMs !== undefined) {
    scale.value = 0;
    const wait = Math.max(0, parts.popDelayMs - at);
    sequence.push(withDelay(wait, withTiming(1, { duration: POP_MS, easing: easeBounce })));
    at += wait + POP_MS;
  }
  for (const start of [...(parts.bumpDelaysMs ?? [])].sort((a, b) => a - b)) {
    const wait = Math.max(0, start - at);
    const half = { duration: BUMP_MS / 2, easing: easeOut };
    sequence.push(withDelay(wait, withTiming(BUMP_SCALE, half)), withTiming(1, half));
    at += wait + BUMP_MS;
  }
  if (sequence.length > 0) scale.value = withSequence(...sequence);
}

const styles = StyleSheet.create({
  fill: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glow: {
    position: 'absolute',
    backgroundColor: palette.white,
  },
});
