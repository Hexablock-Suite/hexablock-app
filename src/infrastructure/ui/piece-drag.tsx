import {
  useContext,
  useEffect,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
  type Ref,
} from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, PointerType, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';

import type { DropSpace, ScreenPoint } from '../../adapters/board/board-layout';
import type { MovePreview } from '../../adapters/game-presenter';
import type { BoardPreview, BoardTarget, MeasuredBoard } from '../board/board-view';
import { placesAt } from '../board/drop-lookup';
import { useReducedMotion } from '../reduced-motion';
import { easeOut } from './motion';
import { ScreenServicesContext } from './screen-services';

// The drag of the parts of one tray (#291, #825): a piece of Hexa Lines or Hexa Fit, or a stack of
// Hexa Sort. The game stage gives it to the move controls as `dragArea()`, as it gives them the
// board. So the controls import only the types of this file, and a test of the composition root,
// which loads the controls, loads no animation library.
//
// The gesture and the copy run on the UI thread, with worklets and shared values. So the copy
// follows the finger while the JS thread is busy. The UI thread tells the JS thread three things:
// a part is lifted, the spaces near the copy changed, and the part is released.
// The JS thread measures the board at the lift and gives its spaces to the UI thread as plain data.
// It asks the rules when the spaces change, and it plays the move of a release.

// A drag starts after the pointer moves this length, so a shorter move stays a press (#291,
// as the team prototype).
const DRAG_START = 6;
// The copy floats above a touch, so the finger does not cover the place where the part lands.
// The height follows the cell of the board in play (#825): 56 points on the Lines board of a
// usual phone, whose cell is 37 points wide. The limits keep the copy over a finger on a board of
// small cells, and near the finger on a board of large cells.
const TOUCH_LIFT_CELLS = 1.5;
const LEAST_TOUCH_LIFT = 44;
const LARGEST_TOUCH_LIFT = 72;
// The copy of a part that plays nothing goes back to its place of the tray in this time (#825).
// The player sees it back within 200 ms: the rest is for the jumps between the two threads.
const RETURN_MS = 120;
// The share of its place of the tray that the drawing of a part takes. The copy shrinks to it.
const PLACE_SHARE = 0.7;

// A part of the tray that the player can drag onto the board (#291). The move controls of the game
// give it, so this file names no game and no variant.
export interface DragPart<TCoord, TIntent, TCellView> {
  // The copy of the part at the cell size `cellSize` of the board, with the origin of the part
  // on the point of the drag.
  copy(cellSize: number): DragCopy;
  // The cell view of each space that the part covers, so the preview draws the part as the board
  // draws a placed one (#825).
  readonly landing: TCellView;
  // The cells of the part around its origin, and its anchor: the cell that the space of
  // `intentAt()` takes. A part of one cell gives neither: it covers the space under the point.
  readonly cells?: readonly TCoord[];
  readonly anchor?: TCoord;
  // The intent of a release with the anchor of the part on the space `at`: the same intent as
  // a press on that space, so the rules decide it.
  intentAt(at: TCoord): TIntent;
}

// The copy of a dragged part.
export interface DragCopy {
  // The top left corner of the copy, from the point that the drag gives.
  readonly corner: ScreenPoint;
  readonly width: number;
  readonly height: number;
  readonly view: ReactNode;
}

// The drag of one tray, for the controls that draw the board and the tray. The controls give
// `target` and `preview` to the board, and draw each part inside `source()`.
export interface TrayDrag<TCoord, TIntent, TCellView> {
  readonly target: Ref<BoardTarget<TCoord>>;
  readonly preview: BoardPreview<TCoord, TCellView> | undefined;
  // The key of the part of the drag, until its copy is back or its move shows. The tray leaves a
  // faint mark in its place.
  readonly dragged: string | undefined;
  // The source of the drag of one part, named by `key`. `draw` draws the part in the tray. Its
  // `endsDrag` is true while the pointer ends a drag: the web sends a press after the release of
  // a mouse drag, and the part must not take it.
  source(
    key: string,
    part: DragPart<TCoord, TIntent, TCellView>,
    draw: (endsDrag: () => boolean) => ReactNode,
  ): ReactNode;
}

// One drag on the UI thread: its number, which never repeats on this screen, and its part.
interface HeldDrag {
  readonly id: number;
  readonly key: string;
}

// What the two threads share about the drag of one tray.
interface DragSignals {
  // The point of the copy in the window, and its scale.
  readonly x: SharedValue<number>;
  readonly y: SharedValue<number>;
  readonly scale: SharedValue<number>;
  // The share of the way back to the tray that the copy has flown.
  readonly flight: SharedValue<number>;
  // The drag that a finger holds now. Only the UI thread starts and ends one, so two fingers never
  // hold two drags.
  readonly held: SharedValue<HeldDrag | null>;
  // The number of the last drag.
  readonly count: SharedValue<number>;
  // The measured spaces of the board for the part of the drag `id`.
  readonly board: SharedValue<{
    readonly id: number;
    readonly spaces: readonly DropSpace[];
  } | null>;
  // The last places that the UI thread told, or null before the first ones of a drag.
  readonly places: SharedValue<readonly number[] | null>;
}

// One drag on the JS thread: the part, the tray that held it, the place of the part in the window
// and the board once measured, and the last spot asked. `released` holds the point of a release
// that came before the measure of the board.
interface Drag<TCoord, TIntent, TCellView> {
  readonly id: number;
  readonly key: string;
  readonly tray: unknown;
  readonly part: DragPart<TCoord, TIntent, TCellView>;
  readonly copy: DragCopy;
  place?: { readonly center: ScreenPoint; readonly width: number; readonly height: number };
  board?: { readonly measured: MeasuredBoard<TCoord>; readonly spaces: readonly DropSpace[] };
  released?: ScreenPoint;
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

// The height of the copy above a touch on a board of cells of the size `cellSize`.
function touchLiftOf(cellSize: number): number {
  return Math.min(
    LARGEST_TOUCH_LIFT,
    Math.max(LEAST_TOUCH_LIFT, Math.round(cellSize * TOUCH_LIFT_CELLS)),
  );
}

// True when two lists name the same spaces in the same order.
function sameList(one: readonly unknown[], other: readonly unknown[]): boolean {
  'worklet';
  return one.length === other.length && one.every((at, index) => at === other[index]);
}

// Looks for the spaces near the copy of the drag `id`, on the UI thread. It tells them to the JS
// thread through `tell` only when they change, so the rules answer once for each new place.
function lookAtBoard(
  signals: DragSignals,
  id: number,
  tell: (id: number, places: readonly number[]) => void,
): void {
  'worklet';
  const board = signals.board.get();
  if (board === null || board.id !== id || signals.held.get()?.id !== id) return;
  const found = placesAt(board.spaces, { x: signals.x.get(), y: signals.y.get() });
  const told = signals.places.get();
  if (told !== null && sameList(told, found)) return;
  signals.places.set(found);
  scheduleOnRN(tell, id, found);
}

// Takes the measured spaces of the board for the drag `id`, and looks at them at once: the finger
// can rest on a space already.
function takeBoard(
  signals: DragSignals,
  id: number,
  spaces: readonly DropSpace[],
  tell: (id: number, places: readonly number[]) => void,
): void {
  'worklet';
  signals.board.set({ id, spaces });
  signals.places.set(null);
  lookAtBoard(signals, id, tell);
}

// Ends the drag `id` with no release, when the tray of its part is gone.
function letGo(signals: DragSignals, id: number): void {
  'worklet';
  if (signals.held.get()?.id === id) signals.held.set(null);
}

// Moves the copy of the drag `id` to `home`, and then calls `landed`. A new drag owns the copy, so
// the old one then ends at once.
function flyHome(
  signals: DragSignals,
  id: number,
  home: { readonly x: number; readonly y: number; readonly scale: number },
  landed: (id: number) => void,
): void {
  'worklet';
  if (signals.held.get() !== null) {
    scheduleOnRN(landed, id);
    return;
  }
  const glide = { duration: RETURN_MS, easing: easeOut };
  signals.x.set(withTiming(home.x, glide));
  signals.y.set(withTiming(home.y, glide));
  signals.scale.set(withTiming(home.scale, glide));
  // A value that is already at its end ends at once, and a small piece keeps its scale. So the
  // flight has its own value, which always takes the whole time.
  signals.flight.set(0);
  signals.flight.set(
    withTiming(1, glide, () => {
      'worklet';
      scheduleOnRN(landed, id);
    }),
  );
}

// The answer of the rules about the places of a spot (#291, #715). The rules choose the place in
// one call: the screen only reads the position that they give, and the spaces that the move would
// clear (#825). It asks nothing for a point off the board.
async function placeOf<TCoord>(
  places: readonly TCoord[],
  ask: (places: readonly TCoord[]) => Promise<MovePreview<TCoord> | undefined>,
): Promise<{
  readonly place: TCoord | undefined;
  readonly shown?: TCoord;
  readonly fits: boolean;
  readonly cleared: readonly TCoord[];
}> {
  if (places.length === 0) return { place: undefined, fits: false, cleared: [] };
  const answer = await ask(places);
  if (answer === undefined) return { place: places[0], fits: false, cleared: [] };
  if (answer.accepted === undefined) {
    return { place: undefined, shown: places[0], fits: false, cleared: [] };
  }
  const at = places[answer.accepted];
  return { place: at, shown: at, fits: true, cleared: answer.cleared };
}

export interface PieceDragAreaProps<TCoord, TIntent, TCellView> {
  // The tray of the view model now: the presenter keeps the tray on a rejected move and replaces it
  // on an accepted one.
  readonly tray: unknown;
  // The cell size of the board in play, for the copy and for its height above a finger.
  readonly cellSize: number;
  // Plays the move of an intent. It ends when the screen shows the answer.
  readonly play: (intent: TIntent) => Promise<void>;
  // Which of the moves of some intents the game would accept first (`GamePresenter.onPreview()`).
  readonly ask: (intents: readonly TIntent[]) => Promise<MovePreview<TCoord> | undefined>;
  // Draws the board and the tray.
  readonly children: (drag: TrayDrag<TCoord, TIntent, TCellView>) => ReactNode;
}

// The area of a screen with a drag: it draws the board and the tray of the controls and, over them,
// the copy of the dragged part. The gesture needs `GestureHandlerRootView` around the app.
// One drag at a time: while a finger drags a part, a second finger takes no part, and its moves
// and its release change nothing. So the copy never jumps between two fingers. A drag that started
// on a tray that the presenter has replaced shows no copy and plays nothing.
// The drag measures the board once, when it starts. When the spaces near the point of the copy
// change, and only then, it asks `ask` which of the intents of the part on them the game would
// accept first, with one call for all of them. The board draws the part in green on the place that
// the rules chose, or in red on the first guess when they accept none, and it marks the spaces that
// the move would clear. On hexagons and squares the first guess is the space under the anchor of
// the part. On triangles a space that points the other way cannot take the anchor, so the drag
// offers the neighbors of that space that can (`dropSpacesOf()`), and the rules choose the first
// that they accept (`PreviewMove`, #715). So the place of a release is the place of the preview.
// An answer that comes after a newer question paints nothing.
// A release on a green place plays the intent through `play`, and the preview stays until the board
// shows the move. A release on a red place plays the sound `invalid` (#294) and no move, and a
// release off the board plays nothing: in both, the copy goes back to its place in the tray (#825).
// When the screen cannot tell (`ask` answers `undefined`), a release plays the first place, and the
// rules decide, as with no preview. A drag drawn outside the root layout has no root and plays no
// sound. With the reduced motion of the system on, no copy follows the pointer and nothing flies
// back, and the preview still shows where the part goes.
export function PieceDragArea<TCoord, TIntent, TCellView>({
  tray,
  cellSize,
  play,
  ask,
  children,
}: PieceDragAreaProps<TCoord, TIntent, TCellView>) {
  const services = useContext(ScreenServicesContext);
  const reduced = useReducedMotion();
  const target = useRef<BoardTarget<TCoord>>(null);
  const signals: DragSignals = {
    x: useSharedValue(0),
    y: useSharedValue(0),
    scale: useSharedValue(1),
    flight: useSharedValue(0),
    held: useSharedValue<HeldDrag | null>(null),
    count: useSharedValue(0),
    board: useSharedValue<{ id: number; spaces: readonly DropSpace[] } | null>(null),
    places: useSharedValue<readonly number[] | null>(null),
  };
  // The drag now and the turn of its last preview. They are refs, so an answer reads them with no
  // wait for a render.
  const live = useRef<Drag<TCoord, TIntent, TCellView>>(undefined);
  const turn = useRef(0);
  // The props now, for the answers that come after a later render.
  const latest = useRef({ tray, play, ask, reduced });
  useEffect(() => {
    latest.current = { tray, play, ask, reduced };
  });
  const [lifted, setLifted] = useState<Drag<TCoord, TIntent, TCellView>>();
  const [preview, setPreview] = useState<BoardPreview<TCoord, TCellView>>();
  const current = lifted?.tray === tray ? lifted : undefined;

  // Ends `drag`: the copy, the preview and the faint mark of the tray go.
  const end = (drag: Drag<TCoord, TIntent, TCellView>) => {
    if (live.current !== drag) return;
    live.current = undefined;
    setLifted(undefined);
    setPreview(undefined);
  };
  const onLanded = (id: number) => {
    if (live.current?.id === id) end(live.current);
  };
  // Takes the copy of `drag` back to its place in the tray.
  const goHome = (drag: Drag<TCoord, TIntent, TCellView>) => {
    if (live.current !== drag) return;
    setPreview(undefined);
    const { place, copy } = drag;
    if (place === undefined || latest.current.reduced) return end(drag);
    // The center of the copy goes to the center of the place.
    const home = {
      x: place.center.x - copy.corner.x - copy.width / 2,
      y: place.center.y - copy.corner.y - copy.height / 2,
      scale: Math.min(
        1,
        (PLACE_SHARE * place.width) / copy.width,
        (PLACE_SHARE * place.height) / copy.height,
      ),
    };
    scheduleOnUI(flyHome, signals, drag.id, home, onLanded);
  };
  // The spot of the spaces at `positions`. It asks the rules only for new places, and it shows the
  // answer while `drag` is the drag now and the answer is the last one asked.
  const spotOf = (
    drag: Drag<TCoord, TIntent, TCellView>,
    measured: MeasuredBoard<TCoord>,
    positions: readonly number[],
  ): Spot<TCoord> => {
    const { part } = drag;
    const places = positions.map((position) => measured.spaces[position]);
    if (drag.spot !== undefined && sameList(drag.spot.places, places)) return drag.spot;
    const shown = ++turn.current;
    if (places.length === 0) setPreview(undefined);
    const place = placeOf(places, (spaces) =>
      latest.current.ask(spaces.map((space) => part.intentAt(space))),
    ).then((answer) => {
      if (live.current !== drag || shown !== turn.current) return answer.place;
      // With no answer of the rules, the board shows no color, not the color of the last space.
      if (answer.shown === undefined) setPreview(undefined);
      else {
        const spaces =
          part.cells === undefined || part.anchor === undefined
            ? [answer.shown]
            : measured.covered(answer.shown, part.cells, part.anchor);
        setPreview({
          spaces,
          cell: part.landing,
          fits: answer.fits,
          cleared: answer.cleared,
          turn: shown,
        });
      }
      return answer.place;
    });
    drag.spot = { places, place };
    return drag.spot;
  };
  // Plays the release of `drag` on the point `at`, or takes its copy back. The places come from the
  // lookup of the preview, so the move plays where the preview showed it.
  const settle = async (
    drag: Drag<TCoord, TIntent, TCellView>,
    board: NonNullable<Drag<TCoord, TIntent, TCellView>['board']>,
    at: ScreenPoint,
  ) => {
    let refused = false;
    try {
      const spot = spotOf(drag, board.measured, placesAt(board.spaces, at));
      const place = await spot.place;
      // The tray changed while the rules answered, so the part is no longer there.
      if (drag.tray !== latest.current.tray) return;
      if (place !== undefined) return await latest.current.play(drag.part.intentAt(place));
      refused = true;
      if (spot.places.length > 0) services?.invalid();
    } finally {
      if (refused) goHome(drag);
      else end(drag);
    }
  };
  const onPlaces = (id: number, positions: readonly number[]) => {
    const drag = live.current;
    if (drag?.id !== id || drag.board === undefined) return;
    spotOf(drag, drag.board.measured, positions);
  };
  const onLift = (
    id: number,
    key: string,
    part: DragPart<TCoord, TIntent, TCellView>,
    place: ComponentRef<typeof View> | null,
  ) => {
    const board = target.current;
    if (board === null) return;
    const drag: Drag<TCoord, TIntent, TCellView> = {
      id,
      key,
      tray: latest.current.tray,
      part,
      copy: part.copy(cellSize),
    };
    live.current = drag;
    setLifted(drag);
    setPreview(undefined);
    place?.measureInWindow((x, y, width, height) => {
      drag.place = { center: { x: x + width / 2, y: y + height / 2 }, width, height };
    });
    board.measure((measured) => {
      const spaces = measured.dropSpaces(part.anchor);
      drag.board = { measured, spaces };
      if (drag.released !== undefined) void settle(drag, drag.board, drag.released);
      else scheduleOnUI(takeBoard, signals, id, spaces, onPlaces);
    });
  };
  const onDrop = (id: number, at: ScreenPoint | null) => {
    const drag = live.current;
    if (drag?.id !== id) return;
    if (at === null) return goHome(drag);
    // A release before the measure of the board waits for it.
    if (drag.board === undefined) drag.released = at;
    else void settle(drag, drag.board, at);
  };

  // A new tray ends the drag of a part of the old one.
  useEffect(() => {
    const drag = live.current;
    if (drag === undefined || drag.tray === tray) return;
    end(drag);
    scheduleOnUI(letGo, signals, drag.id);
  });

  return (
    <DragLayer
      signals={signals}
      copy={current?.copy}
      previewing={current !== undefined && preview !== undefined && preview.spaces.length > 0}
      reduced={reduced}
    >
      {children({
        target,
        preview: current === undefined ? undefined : preview,
        dragged: current?.key,
        source: (key, part, draw) => (
          <DragSource
            key={key}
            name={key}
            signals={signals}
            touchLift={touchLiftOf(cellSize)}
            onLift={(id, place) => onLift(id, key, part, place)}
            onPlaces={onPlaces}
            onDrop={onDrop}
          >
            {draw}
          </DragSource>
        ),
      })}
    </DragLayer>
  );
}

interface DragSourceProps {
  // The name of the part in its tray.
  readonly name: string;
  readonly signals: DragSignals;
  // The height of the copy above a touch.
  readonly touchLift: number;
  // The drag `id` starts on the view `place`.
  readonly onLift: (id: number, place: ComponentRef<typeof View> | null) => void;
  // The spaces near the copy of the drag `id` changed.
  readonly onPlaces: (id: number, places: readonly number[]) => void;
  // The drag `id` ends on the point of the copy, or on none when the system cancels the gesture.
  readonly onDrop: (id: number, at: ScreenPoint | null) => void;
  readonly children: (endsDrag: () => boolean) => ReactNode;
}

// A part of the screen that the player can drag with a finger or a mouse (#291). Each point of the
// drag is the point of the copy: the pointer, or a point above it for a touch. So a release lands
// where the player sees the copy. The callbacks of the gesture are worklets on the UI thread.
function DragSource({
  name,
  signals,
  touchLift,
  onLift,
  onPlaces,
  onDrop,
  children,
}: DragSourceProps) {
  const place = useRef<ComponentRef<typeof View>>(null);
  const dragging = useRef(false);
  const lift = (id: number) => {
    dragging.current = true;
    onLift(id, place.current);
  };
  // The finger is up, so the part takes presses again. The press of the web comes in the same task
  // as the release, so a timer ends the drag after it.
  const rest = () => {
    setTimeout(() => {
      dragging.current = false;
    });
  };
  const drag = usePanGesture({
    minDistance: DRAG_START,
    onActivate: (event) => {
      'worklet';
      if (signals.held.get() !== null) return;
      const id = signals.count.get() + 1;
      signals.count.set(id);
      signals.held.set({ id, key: name });
      moveCopy(signals, event, touchLift);
      signals.scale.set(1);
      scheduleOnRN(lift, id);
    },
    onUpdate: (event) => {
      'worklet';
      const held = signals.held.get();
      if (held === null || held.key !== name) return;
      moveCopy(signals, event, touchLift);
      lookAtBoard(signals, held.id, onPlaces);
    },
    onDeactivate: (event) => {
      'worklet';
      // A new tray can end the drag before the finger is up, so this call needs no held drag.
      scheduleOnRN(rest);
      const held = signals.held.get();
      if (held === null || held.key !== name) return;
      signals.held.set(null);
      if (event.canceled) {
        scheduleOnRN(onDrop, held.id, null);
        return;
      }
      moveCopy(signals, event, touchLift);
      scheduleOnRN(onDrop, held.id, { x: signals.x.get(), y: signals.y.get() });
    },
  });
  return (
    <GestureDetector gesture={drag}>
      <View ref={place} collapsable={false}>
        {children(() => dragging.current)}
      </View>
    </GestureDetector>
  );
}

// Puts the copy on the pointer of `event`, or `touchLift` above it for a touch.
function moveCopy(
  signals: DragSignals,
  event: {
    readonly absoluteX: number;
    readonly absoluteY: number;
    readonly pointerType: PointerType;
  },
  touchLift: number,
): void {
  'worklet';
  signals.x.set(event.absoluteX);
  signals.y.set(event.absoluteY - (event.pointerType === PointerType.TOUCH ? touchLift : 0));
}

interface DragLayerProps {
  readonly signals: DragSignals;
  // The copy that follows the point, while a drag is on.
  readonly copy: DragCopy | undefined;
  // Whether the board shows the preview of the drag.
  readonly previewing: boolean;
  readonly reduced: boolean;
  readonly children: ReactNode;
}

// The layer of a screen with a drag: it draws `children` and, over them, the copy at its point.
// The copy takes no press, and the screen reader skips it. A shared value moves it with no new
// render. While the board shows the preview of the drag, the copy hides, as in the team prototype:
// the board draws the part where it lands (#291). With reduced motion on, the layer draws no copy.
function DragLayer({ signals, copy, previewing, reduced, children }: DragLayerProps) {
  const layer = useRef<ComponentRef<typeof View>>(null);
  const [origin, setOrigin] = useState<ScreenPoint>();
  const dragging = copy !== undefined;
  // The place of the layer in the window turns the point of the window into a place in the layer.
  useEffect(() => {
    if (dragging) layer.current?.measureInWindow((x, y) => setOrigin({ x, y }));
  }, [dragging]);
  const { x, y, scale } = signals;
  const follow = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }, { translateY: y.get() }, { scale: scale.get() }],
  }));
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
            testID="drag-copy"
            style={[
              styles.copy,
              { left: copy.corner.x - origin.x, top: copy.corner.y - origin.y },
              previewing && styles.hidden,
              follow,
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
