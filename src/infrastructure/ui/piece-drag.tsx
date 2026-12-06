import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { GestureDetector, PointerType, usePanGesture } from 'react-native-gesture-handler';

import type { ScreenPoint } from '../../adapters/board/board-layout';
import type { BoardTarget } from '../board/board-view';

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
  // The intent of a release with the origin of the part on the space `at`: the same intent as
  // a press on that space, so the rules decide it.
  intentAt(at: TCoord): TIntent;
}

// The drag of the parts of one tray (#291). `version` is the tray of the view model now: the
// presenter keeps the tray on a rejected move and replaces it on an accepted one. A drag that
// started on a tray that the presenter has replaced shows no copy and plays nothing.
// The controls give `target` to the board, `point` and `copy` to `DragLayer`, and the handlers of
// `handlersOf()` to the `DragSource` of each part. `dragged` names the part of the drag, so the
// tray can leave a faint mark in its place. A release on a space plays the intent of the part on
// that space through `play`, and a release anywhere else plays nothing.
export function usePieceDrag<TCoord, TIntent>(version: unknown, play: (intent: TIntent) => void) {
  const target = useRef<BoardTarget<TCoord>>(null);
  const [point] = useState(() => new Animated.ValueXY());
  // The part of the drag and the tray that held it. A ref, so a release reads it with no wait for
  // a render.
  const held = useRef<{ readonly version: unknown; readonly part: DragPart<TCoord, TIntent> }>(
    undefined,
  );
  const [lifted, setLifted] = useState<{
    readonly version: unknown;
    readonly key: string;
    readonly copy: DragCopy;
  }>();
  const current = lifted?.version === version ? lifted : undefined;
  const handlersOf = (key: string, part: DragPart<TCoord, TIntent>): DragHandlers => ({
    onLift: (at) => {
      const size = target.current?.cellSize;
      if (size === undefined) return;
      point.setValue(at);
      held.current = { version, part };
      setLifted({ version, key, copy: part.copy(size) });
    },
    onMove: (at) => point.setValue(at),
    onDrop: (at) => {
      const drag = held.current;
      held.current = undefined;
      setLifted(undefined);
      if (at === undefined || drag === undefined || drag.version !== version) return;
      target.current?.coordUnder(at, (space) => {
        if (space !== undefined) play(drag.part.intentAt(space));
      });
    },
  });
  return { target, point, copy: current?.copy, dragged: current?.key, handlersOf };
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
  readonly children: ReactNode;
}

// The area of a screen with a drag: it draws `children` and, over them, the copy at the point.
// The copy takes no press, and the screen reader skips it.
export function DragLayer({ point, copy, children }: DragLayerProps) {
  const layer = useRef<ComponentRef<typeof View>>(null);
  const [origin, setOrigin] = useState<ScreenPoint>();
  const dragging = copy !== undefined;
  // The place of the layer in the window turns the point of the window into a place in the layer.
  useEffect(() => {
    if (dragging) layer.current?.measureInWindow((x, y) => setOrigin({ x, y }));
  }, [dragging]);
  return (
    <View ref={layer} collapsable={false} style={styles.layer}>
      {children}
      {copy === undefined || origin === undefined ? null : (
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
});
