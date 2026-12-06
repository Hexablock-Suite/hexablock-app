import { useContext, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, View } from 'react-native';
import { GestureDetector, PointerType, usePanGesture } from 'react-native-gesture-handler';

import type { ScreenPoint } from '../../adapters/board/board-layout';
import type { BoardPreview, BoardTarget, MeasuredBoard } from '../board/board-view';
import { ScreenServicesContext } from './screen-services';

// A drag starts after the pointer moves this length, so a shorter move stays a press (#291,
// as the team prototype).
const DRAG_START = 6;
// The copy floats this height above a touch, so the finger does not cover it (as the prototype).
const TOUCH_LIFT = 56;

// What a drag tells its source: the start, each move and the end.
export interface DragHandlers {
  // The drag starts: the point of the window where the copy goes.
  readonly onLift: (at: ScreenPoint) => void;
  // The pointer moves: the new point of the copy.
  readonly onMove: (at: ScreenPoint) => void;
  // The drag ends: the point where the player released the copy, or `undefined`
  // when the system cancels the gesture.
  readonly onDrop: (at: ScreenPoint | undefined) => void;
}

interface DragSourceProps extends DragHandlers {
  // Draws the part. `endsDrag` is true while the pointer ends a drag: the web sends a press
  // after the release of a mouse drag, and the part must not take it.
  readonly children: (endsDrag: () => boolean) => ReactNode;
}

// A part of the screen that the player can drag with a finger or a mouse (#291). Each point
// that it gives is the point of the copy: the pointer, or a point above it for a touch.
// So a release lands where the player sees the copy. The callbacks run on the JS thread,
// as the swipe of Merge does. The gesture needs `GestureHandlerRootView` around the app.
export function DragSource({ onLift, onMove, onDrop, children }: DragSourceProps) {
  const dragging = useRef(false);
  const drag = usePanGesture({
    minDistance: DRAG_START,
    runOnJS: true,
    disableReanimated: true,
    onActivate: (event) => {
      dragging.current = true;
      onLift(copyPointOf(event));
    },
    onUpdate: (event) => onMove(copyPointOf(event)),
    onDeactivate: (event) => {
      // The press of the web comes in the same task as the release, so a timer ends the drag
      // after it.
      setTimeout(() => {
        dragging.current = false;
      });
      onDrop(event.canceled ? undefined : copyPointOf(event));
    },
  });
  return (
    <GestureDetector gesture={drag}>
      <View>{children(() => dragging.current)}</View>
    </GestureDetector>
  );
}

function copyPointOf(event: {
  readonly absoluteX: number;
  readonly absoluteY: number;
  readonly pointerType: PointerType;
}): ScreenPoint {
  const lift = event.pointerType === PointerType.TOUCH ? TOUCH_LIFT : 0;
  return { x: event.absoluteX, y: event.absoluteY - lift };
}

// A part of the tray that the player can drag onto the board (#291): a piece of Hexa Lines or
// Hexa Fit, or a stack of Hexa Sort. The move controls of the game give it, so this file names
// no game and no variant.
export interface DragPart<TCoord, TIntent> {
  // The copy of the part at the cell size `cellSize` of the board, with the origin of the part
  // on the point of the drag.
  copy(cellSize: number): DragCopy;
  // The cells of the part around its origin, and its anchor: the cell that the space of
  // `intentAt()` takes. A part of one cell gives neither: it covers the space under the point.
  readonly cells?: readonly TCoord[];
  readonly anchor?: TCoord;
  // The intent of a release with the anchor of the part on the space `at`: the same intent as
  // a press on that space, so the rules decide it.
  intentAt(at: TCoord): TIntent;
}

// One drag: the part that it holds and its key, the tray that held the part, the board once
// measured, the last point of the copy and the spot of that point.
interface Drag<TCoord, TIntent> {
  readonly key: string;
  readonly version: unknown;
  readonly part: DragPart<TCoord, TIntent>;
  board?: MeasuredBoard<TCoord>;
  at: ScreenPoint;
  spot?: Spot<TCoord>;
}

// The spaces that can take the anchor of the part near the point of a drag, the first guess first,
// and the space to play on a release, which the answers of the rules give: the first space that
// they accept, the first space that the screen cannot ask about, or none for a red place or a
// point off the board.
interface Spot<TCoord> {
  readonly places: readonly TCoord[];
  readonly place: Promise<TCoord | undefined>;
}

// The answer of the rules about the places of a spot, in their order (#291).
async function placeOf<TCoord>(
  places: readonly TCoord[],
  ask: (at: TCoord) => Promise<boolean | undefined>,
): Promise<{
  readonly place: TCoord | undefined;
  readonly shown?: TCoord;
  readonly fits: boolean;
}> {
  for (const at of places) {
    const fits = await ask(at);
    if (fits === undefined) return { place: at, fits: false };
    if (fits) return { place: at, shown: at, fits: true };
  }
  return { place: undefined, shown: places[0], fits: false };
}

// True when two lists name the same spaces in the same order.
function samePlaces<TCoord>(one: readonly TCoord[], other: readonly TCoord[]): boolean {
  return one.length === other.length && one.every((at, index) => at === other[index]);
}

// The drag of the parts of one tray (#291). `version` is the tray of the view model now: the
// presenter keeps the tray on a rejected move and replaces it on an accepted one. A drag that
// started on a tray that the presenter has replaced shows no copy and plays nothing.
// The controls give `target` and `preview` to the board, `point` and `copy` to `DragLayer`, and
// the handlers of `handlersOf()` to the `DragSource` of each part. `dragged` names the part of the
// drag, so the tray can leave a faint mark in its place.
// One drag at a time: while a finger drags a part, a second finger takes no part, and its moves
// and its release change nothing. So the copy never jumps between two fingers.
// The drag measures the board once, when it starts. When the spaces near the point of the copy
// change, and only then, it asks `ask` whether the game would accept the intent of the part on
// them. The board shows the spaces of the part in green on the first place that the rules accept,
// or in red on the first guess when they accept none. On hexagons and squares the first guess is
// the space under the anchor of the part. On triangles a space that points the other way cannot
// take the anchor, so the drag tries the neighbors of that space that can (`placesNear()`). So the
// place of a release is the place of the preview, and the move plays where the preview shows it.
// A release plays the intent through `play` on the green place, and nothing on a red place or off
// the board. When the screen cannot tell (`ask` answers `undefined`), a release plays the first
// place, and the rules decide, as with no preview. Since #294 a release on a red place plays the
// sound `invalid` through `AudioManager` of the root, as the prototype does; a release off the
// board plays nothing. A drag drawn outside the root layout has no root and plays no sound.
export function usePieceDrag<TCoord, TIntent>(
  version: unknown,
  play: (intent: TIntent) => void,
  ask: (intent: TIntent) => Promise<boolean | undefined>,
) {
  const services = useContext(ScreenServicesContext);
  const target = useRef<BoardTarget<TCoord>>(null);
  const [point] = useState(() => new Animated.ValueXY());
  // The drag now, and the turn of its last preview. Refs, so a move and a release read them with
  // no wait for a render.
  const held = useRef<Drag<TCoord, TIntent>>(undefined);
  const turn = useRef(0);
  const [lifted, setLifted] = useState<{
    readonly version: unknown;
    readonly key: string;
    readonly copy: DragCopy;
  }>();
  const [preview, setPreview] = useState<BoardPreview<TCoord>>();
  const current = lifted?.version === version ? lifted : undefined;
  // The spot of the point `at` on `board`. It asks the rules only for new places, and it shows
  // the answer while `drag` is the drag now and the answer is the last one asked.
  const spotOf = (
    drag: Drag<TCoord, TIntent>,
    board: MeasuredBoard<TCoord>,
    at: ScreenPoint,
  ): Spot<TCoord> => {
    const { part } = drag;
    const places = board.placesFor(at, part.anchor);
    if (drag.spot !== undefined && samePlaces(drag.spot.places, places)) return drag.spot;
    const shown = ++turn.current;
    if (places.length === 0) setPreview(undefined);
    const place = placeOf(places, (space) => ask(part.intentAt(space))).then((answer) => {
      // An answer that came after a newer question, or after the release, paints nothing.
      if (held.current !== drag || shown !== turn.current) return answer.place;
      // With no answer of the rules, the board shows no color, not the color of the last space.
      if (answer.shown === undefined) setPreview(undefined);
      else {
        const spaces =
          part.cells === undefined || part.anchor === undefined
            ? [answer.shown]
            : board.covered(answer.shown, part.cells, part.anchor);
        setPreview({ spaces, fits: answer.fits, turn: shown });
      }
      return answer.place;
    });
    drag.spot = { places, place };
    return drag.spot;
  };
  // The drag of the part `key`, while it is the drag now.
  const dragOf = (key: string) => (held.current?.key === key ? held.current : undefined);
  const handlersOf = (key: string, part: DragPart<TCoord, TIntent>): DragHandlers => ({
    onLift: (at) => {
      const board = target.current;
      if (board === null || held.current !== undefined) return;
      point.setValue(at);
      const drag: Drag<TCoord, TIntent> = { key, version, part, at };
      held.current = drag;
      setLifted({ version, key, copy: part.copy(board.cellSize) });
      board.measure((measured) => {
        drag.board = measured;
        if (held.current === drag) spotOf(drag, measured, drag.at);
      });
    },
    onMove: (at) => {
      const drag = dragOf(key);
      if (drag === undefined) return;
      point.setValue(at);
      drag.at = at;
      if (drag.board !== undefined) spotOf(drag, drag.board, at);
    },
    onDrop: (at) => {
      const drag = dragOf(key);
      if (drag === undefined) return;
      held.current = undefined;
      setLifted(undefined);
      setPreview(undefined);
      if (at === undefined || drag.version !== version) return;
      const settle = (board: MeasuredBoard<TCoord>) => {
        const spot = spotOf(drag, board, at);
        void spot.place.then((space) => {
          if (space !== undefined) play(drag.part.intentAt(space));
          else if (spot.places.length > 0) services?.invalid();
        });
      };
      // A release before the first measure measures the board now.
      if (drag.board === undefined) target.current?.measure(settle);
      else settle(drag.board);
    },
  });
  return {
    target,
    point,
    copy: current?.copy,
    preview: current === undefined ? undefined : preview,
    dragged: current?.key,
    handlersOf,
  };
}

// The copy of a dragged part.
export interface DragCopy {
  // The top left corner of the copy, from the point that the drag gives.
  readonly corner: ScreenPoint;
  readonly view: ReactNode;
}

interface DragLayerProps {
  // The point of the copy in the window. The drag sets it with no new render of the screen.
  readonly point: Animated.ValueXY;
  // The copy that follows the point, while a drag is on.
  readonly copy: DragCopy | undefined;
  // Whether the board shows the preview of the drag. The preview then stands for the copy.
  readonly previewing?: boolean;
  readonly children: ReactNode;
}

// The area of a screen with a drag: it draws `children` and, over them, the copy at the point.
// The copy takes no press, and the screen reader skips it.
// While the board shows the preview of the drag, the copy hides, as in the team prototype: the
// spaces of the preview show where the part goes (#291). With the reduced motion of the system on,
// no copy follows the pointer, and the preview still shows its color.
export function DragLayer({ point, copy, previewing = false, children }: DragLayerProps) {
  const layer = useRef<ComponentRef<typeof View>>(null);
  const [origin, setOrigin] = useState<ScreenPoint>();
  const reduced = useReducedMotion();
  const dragging = copy !== undefined;
  // The place of the layer in the window turns the point of the window into a place in the layer.
  useEffect(() => {
    if (dragging) layer.current?.measureInWindow((x, y) => setOrigin({ x, y }));
  }, [dragging]);
  return (
    <View ref={layer} collapsable={false} style={styles.layer}>
      {children}
      {copy === undefined || origin === undefined || reduced ? null : (
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={StyleSheet.absoluteFill}
        >
          <Animated.View
            style={[
              styles.copy,
              { left: copy.corner.x - origin.x, top: copy.corner.y - origin.y },
              { transform: point.getTranslateTransform() },
              previewing && styles.hidden,
            ]}
          >
            {copy.view}
          </Animated.View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // The layer takes the free height of the column, so the board area inside it grows
  // and centers the board, as the swipe area of Merge does (#490).
  layer: {
    flex: 1,
    alignSelf: 'stretch',
  },
  copy: {
    position: 'absolute',
  },
  hidden: {
    opacity: 0,
  },
});

// Whether the reduced motion of the system is on. It reads React Native, not Reanimated, so the
// controls of the composition root load no animation library.
function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let live = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((on) => {
      if (live) setReduced(on);
    });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      live = false;
      subscription.remove();
    };
  }, []);
  return reduced;
}
