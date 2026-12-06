import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, View } from 'react-native';
import { GestureDetector, PointerType, usePanGesture } from 'react-native-gesture-handler';

import type { ScreenPoint } from '../../adapters/board/board-layout';
import type { BoardPreview, BoardTarget, MeasuredBoard } from '../board/board-view';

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
  // The cells of the part around its origin, for the preview. A part of one cell gives none:
  // it covers the space of its origin.
  readonly cells?: readonly TCoord[];
  // The intent of a release with the origin of the part on the space `at`: the same intent as
  // a press on that space, so the rules decide it.
  intentAt(at: TCoord): TIntent;
}

// One drag: its part, the tray that held it, the board once measured, the last point of the copy
// and the spot of that point.
interface Drag<TCoord, TIntent> {
  readonly version: unknown;
  readonly part: DragPart<TCoord, TIntent>;
  board?: MeasuredBoard<TCoord>;
  at: ScreenPoint;
  spot?: Spot<TCoord>;
}

// The space under the point of a drag and the space to play on a release, which the answer of the
// rules gives: the space when they accept it, or when the screen cannot tell, and none for a red
// place or a point off the board.
interface Spot<TCoord> {
  readonly space: TCoord | undefined;
  readonly place: Promise<TCoord | undefined>;
}

// The drag of the parts of one tray (#291). `version` is the tray of the view model now: the
// presenter keeps the tray on a rejected move and replaces it on an accepted one. A drag that
// started on a tray that the presenter has replaced shows no copy and plays nothing.
// The controls give `target` and `preview` to the board, `point` and `copy` to `DragLayer`, and
// the handlers of `handlersOf()` to the `DragSource` of each part. `dragged` names the part of the
// drag, so the tray can leave a faint mark in its place.
// The drag measures the board once, when it starts. When the space under the point of the copy
// changes, and only then, it asks `ask` whether the game would accept the intent of the part on
// that space, and the board shows the spaces of the part in green or in red. A release plays the
// intent through `play` on a space that the rules accepted, and nothing on a red place or off the
// board. When the screen cannot tell (`ask` answers `undefined`), a release on a space plays it,
// and the rules decide, as with no preview.
export function usePieceDrag<TCoord, TIntent>(
  version: unknown,
  play: (intent: TIntent) => void,
  ask: (intent: TIntent) => Promise<boolean | undefined>,
) {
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
  // The spot of the point `at` on `board`. It asks the rules only for a new space, and it shows
  // the answer while `drag` is the drag now and the answer is the last one asked.
  const spotOf = (
    drag: Drag<TCoord, TIntent>,
    board: MeasuredBoard<TCoord>,
    at: ScreenPoint,
  ): Spot<TCoord> => {
    const space = board.spaceUnder(at);
    if (drag.spot !== undefined && drag.spot.space === space) return drag.spot;
    const shown = ++turn.current;
    if (space === undefined) setPreview(undefined);
    const place =
      space === undefined
        ? Promise.resolve(undefined)
        : ask(drag.part.intentAt(space)).then((fits) => {
            if (fits !== undefined && held.current === drag && shown === turn.current) {
              const { cells } = drag.part;
              const spaces = cells === undefined ? [space] : board.covered(space, cells);
              setPreview({ spaces, fits, turn: shown });
            }
            return fits === false ? undefined : space;
          });
    drag.spot = { space, place };
    return drag.spot;
  };
  const handlersOf = (key: string, part: DragPart<TCoord, TIntent>): DragHandlers => ({
    onLift: (at) => {
      const board = target.current;
      if (board === null) return;
      point.setValue(at);
      const drag: Drag<TCoord, TIntent> = { version, part, at };
      held.current = drag;
      setLifted({ version, key, copy: part.copy(board.cellSize) });
      board.measure((measured) => {
        drag.board = measured;
        if (held.current === drag) spotOf(drag, measured, drag.at);
      });
    },
    onMove: (at) => {
      point.setValue(at);
      const drag = held.current;
      if (drag === undefined) return;
      drag.at = at;
      if (drag.board !== undefined) spotOf(drag, drag.board, at);
    },
    onDrop: (at) => {
      const drag = held.current;
      held.current = undefined;
      setLifted(undefined);
      setPreview(undefined);
      if (at === undefined || drag === undefined || drag.version !== version) return;
      const settle = (board: MeasuredBoard<TCoord>) => {
        void spotOf(drag, board, at).place.then((space) => {
          if (space !== undefined) play(drag.part.intentAt(space));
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
