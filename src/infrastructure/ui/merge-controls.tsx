import { useEffect, useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';

import type { MergeIntent } from '../../adapters/merge-move-mapper';
import type { ScreenWay } from '../../adapters/merge-slide-ways';
import type { MergeCellView, MergePayloadView } from '../../adapters/merge-state-mapper';
import type { Texts } from '../../adapters/texts/text-catalog';
import { Hexagon, HexStone } from './hex-stone';
import { IconButton } from './icon-button';
import type { MoveControls, MoveControlsProps } from './move-controls';
import { swipedWay, useSlideKeys } from './slide-input';
import { lip, palette, radius, display, space } from './theme';
import { LipButton, WoodSign } from './wood';

type MergeProps<TCoord> = MoveControlsProps<TCoord, MergeCellView, MergePayloadView, MergeIntent>;

// A slide button: a round face wide enough for a finger, over its lip.
const BUTTON = 48;
// The room between two neighbor buttons of the ring.
const GAP = space.sm;
// The wood hexagon at the center of the ring.
const HUB = 22;

// The handler of the Merge board: a slide moves every tile, so a press on a space plays nothing.
function ignoreSpace(): void {}

// The move controls of Hexa Merge (classes.md decision 14, issue #177). The game registry
// of the composition root chooses them for Merge, with the slides of the board figure.
// Below the board, one button for each slide sits on a ring around a wood hexagon, at the angle
// of its way on the screen: six on the hexagon, four on the square. Each button names its way
// and sends a `MergeIntent` with the compass name of the way through `GamePresenter.onMove()`.
// `MergeMoveMapper` of layer 3 gives the domain move of that way, so the controls name no class
// of the variant (#405).
// Since #292 a swipe anywhere on the board plays a slide too, and on the web the arrow keys
// and the keys Q, E, Z and C play one. Each plays the way nearest to its own angle.
// The swipe area holds the board only, so a press that starts on a slide button or on the undo
// button is a press, not a swipe. The ring stays, so a screen reader can still play.
// The undo button takes back the last slide through `GamePresenter.onUndo()` (APP-FR-08, issue
// #179). Since #678 it is a small icon button on the right of the bar of the game, as in the team
// prototype. It takes no press while no slide can go back. Merge never redoes, so the controls
// show no redo button: the root answers `canRedo()` false for every Merge game
// (classes.md decision 4).
// When the view model offers to continue, a prompt over the screen shows the offer, as in 2048
// (A3). `ApplyMove` computes the offer (MER-13, #578). The controls keep only whether the player
// closed the prompt of the current answer. An answer with no offer forgets that, so the next
// offer opens the prompt again. While the prompt is open, no slide plays: a key of the web page
// must not answer the offer for the player.
export class MergeControls<TCoord> implements MoveControls<
  TCoord,
  MergeCellView,
  MergePayloadView,
  MergeIntent
> {
  constructor(private readonly ways: readonly ScreenWay[]) {}

  render(props: MergeProps<TCoord>): ReactNode {
    return <MergePlay ways={this.ways} {...props} />;
  }

  actions({ model, undo }: Pick<MergeProps<TCoord>, 'model' | 'undo' | 'redo'>): ReactNode {
    if (model.undo === undefined) return null;
    return (
      <IconButton
        icon="undo"
        label={model.undo.label}
        size="sm"
        disabled={!model.undo.enabled}
        onPress={undo}
      />
    );
  }
}

// The board, the ring of slide buttons and the prompt of the target tile.
function MergePlay<TCoord>({
  ways,
  model,
  texts,
  play,
  board,
}: MergeProps<TCoord> & { readonly ways: readonly ScreenWay[] }) {
  const [closed, setClosed] = useState(false);
  const offered = model.offersToContinue === true;
  const prompting = offered && !closed;
  const ring = ringOf(ways);
  const slide = (way: ScreenWay) => {
    if (!prompting) play({ toward: way.compass });
  };
  useSlideKeys(ways, slide);

  // An answer with no offer ends the offer that the player closed.
  useEffect(() => {
    if (!offered) setClosed(false);
  }, [offered]);

  return (
    <>
      <SwipeArea ways={ways} onSwipe={slide}>
        {board(ignoreSpace)}
      </SwipeArea>
      <View style={[styles.pad, { width: ring.width, height: ring.height }]}>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[styles.hub, { left: ring.hub.x - HUB / 2, top: ring.hub.y - HUB / 2 }]}
        >
          <Hexagon size={HUB} color={palette.wood} />
        </View>
        {ring.places.map(({ way, left, top }) => (
          <SlideButton
            key={way.compass}
            label={texts[`play.merge.slide.${way.compass}`]}
            angle={way.angle}
            left={left}
            top={top}
            onPress={() => slide(way)}
          />
        ))}
      </View>
      <TargetPrompt visible={prompting} texts={texts} onContinue={() => setClosed(true)} />
    </>
  );
}

interface SwipeAreaProps {
  readonly ways: readonly ScreenWay[];
  readonly onSwipe: (way: ScreenWay) => void;
  readonly children: ReactNode;
}

// The area of the board that takes a swipe (issue #292). When the finger lifts, the swipe gives
// the way nearest to its angle to `onSwipe`. A swipe shorter than the threshold, or a gesture
// that the system cancels, plays nothing. The callback runs on the JS thread, because it plays
// a move through the presenter. The gesture needs `GestureHandlerRootView` around the app.
function SwipeArea({ ways, onSwipe, children }: SwipeAreaProps) {
  const swipe = usePanGesture({
    testID: 'merge-swipe',
    runOnJS: true,
    disableReanimated: true,
    onDeactivate: (event) => {
      if (event.canceled) return;
      const way = swipedWay(ways, event.translationX, event.translationY);
      if (way !== undefined) onSwipe(way);
    },
  });
  return (
    <GestureDetector gesture={swipe}>
      <View testID="merge-swipe-area" style={styles.swipeArea}>
        {children}
      </View>
    </GestureDetector>
  );
}

interface Ring {
  readonly width: number;
  readonly height: number;
  readonly hub: { readonly x: number; readonly y: number };
  readonly places: readonly {
    readonly way: ScreenWay;
    readonly left: number;
    readonly top: number;
  }[];
}

// The places of the buttons on the ring, inside the smallest box that holds them.
// The radius keeps a gap between two neighbor buttons and around the hub.
// Each center falls on a whole pixel (issue #318). The language lets each engine round
// `Math.sin` and `Math.cos` in its own way, so the last bit of a result can differ between
// the web server and the browser. A whole pixel hides that bit, so the style of the server HTML
// matches the style of the client, and the screen hydrates with no warning.
function ringOf(ways: readonly ScreenWay[]): Ring {
  const turns = ways.map((way) => way.angle).sort((a, b) => a - b);
  const steps = turns.map((angle, i) => (turns[i + 1] ?? turns[0] + 2 * Math.PI) - angle);
  const narrowest = Math.min(Math.PI, ...steps);
  const reach = Math.max((BUTTON + GAP) / (2 * Math.sin(narrowest / 2)), (BUTTON + HUB) / 2 + GAP);
  const centers = ways.map((way) => ({
    way,
    x: Math.round(reach * Math.cos(way.angle)),
    y: Math.round(reach * Math.sin(way.angle)),
  }));
  const left = Math.min(...centers.map(({ x }) => x)) - BUTTON / 2;
  const top = Math.min(...centers.map(({ y }) => y)) - BUTTON / 2;
  const right = Math.max(...centers.map(({ x }) => x)) + BUTTON / 2;
  const bottom = Math.max(...centers.map(({ y }) => y)) + BUTTON / 2 + lip.sm;
  return {
    width: right - left,
    height: bottom - top,
    hub: { x: -left, y: -top },
    places: centers.map(({ way, x, y }) => ({
      way,
      left: x - BUTTON / 2 - left,
      top: y - BUTTON / 2 - top,
    })),
  };
}

interface SlideButtonProps {
  readonly label: string;
  readonly angle: number;
  readonly left: number;
  readonly top: number;
  readonly onPress: () => void;
}

// One slide button: a light face with a chevron that points along the way, over a wood lip.
// A pressed button sinks onto its lip, and its bounds do not change. The screen reader reads
// the label, for example «Deslizar al este».
// The chevron turns by whole degrees, for the same reason as the ring: the angle of a way comes
// from `Math.atan2`, and its last bit can differ between the server and the browser (#318).
function SlideButton({ label, angle, left, top, onPress }: SlideButtonProps) {
  const degrees = Math.round((angle * 180) / Math.PI);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={space.xs}
      onPress={onPress}
      style={[styles.slide, { left, top }]}
    >
      {({ pressed }) => (
        <>
          <View style={styles.slideLip} />
          <View style={[styles.slideFace, pressed && styles.pressed]}>
            <View style={[styles.chevron, { transform: [{ rotate: `${degrees}deg` }] }]}>
              <View style={[styles.arm, styles.upperArm]} />
              <View style={[styles.arm, styles.lowerArm]} />
            </View>
          </View>
        </>
      )}
    </Pressable>
  );
}

interface TargetPromptProps {
  readonly visible: boolean;
  readonly texts: Texts;
  readonly onContinue: () => void;
}

// The prompt of the target tile: a wood sign over a veil, with a sun stone, a title,
// one line and the button that continues the game. The back gesture of the system continues too.
function TargetPrompt({ visible, texts, onContinue }: TargetPromptProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onContinue}
    >
      <View style={styles.scrim}>
        <WoodSign style={styles.promptSign}>
          <View accessibilityViewIsModal style={styles.prompt}>
            <HexStone size={56} colors={{ tone: palette.sun, wash: palette.white }} />
            <Text accessibilityRole="header" style={styles.promptTitle}>
              {texts['play.merge.target.title']}
            </Text>
            <Text style={styles.promptBody}>{texts['play.merge.target.body']}</Text>
            <LipButton
              label={texts['play.merge.target.continue']}
              look="sun"
              onPress={onContinue}
            />
          </View>
        </WoodSign>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  // The swipe area takes the free height of the column, as the board area of the stage does
  // in the other games (#490). The board area grows inside it and centers the board.
  // Without the growth, the area has no height on the phone, and the board overflows
  // onto the title, the score bar and the slide buttons.
  swipeArea: {
    flex: 1,
    alignSelf: 'stretch',
  },
  pad: {
    alignSelf: 'center',
    marginBottom: space.md,
  },
  hub: {
    position: 'absolute',
  },
  slide: {
    position: 'absolute',
    width: BUTTON,
    height: BUTTON + lip.sm,
  },
  slideLip: {
    position: 'absolute',
    top: lip.sm,
    left: 0,
    width: BUTTON,
    height: BUTTON,
    borderRadius: radius.pill,
    backgroundColor: palette.woodLight,
  },
  slideFace: {
    width: BUTTON,
    height: BUTTON,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderWidth: 3,
    borderColor: palette.trim,
    backgroundColor: palette.panel,
  },
  pressed: {
    transform: [{ translateY: lip.sm }],
  },
  // A chevron of two arms that points east in a box of 20. The arms meet at the right.
  chevron: {
    width: 20,
    height: 20,
  },
  arm: {
    position: 'absolute',
    left: 4,
    width: 12,
    height: 4,
    borderRadius: 2,
    backgroundColor: palette.woodDark,
  },
  upperArm: {
    top: 4.5,
    transform: [{ rotate: '45deg' }],
  },
  lowerArm: {
    top: 11.5,
    transform: [{ rotate: '-45deg' }],
  },
  scrim: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.lg,
    backgroundColor: palette.scrim,
  },
  promptSign: {
    width: '100%',
    maxWidth: 360,
  },
  prompt: {
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
  },
  promptTitle: {
    color: palette.ink,
    ...display,
    fontSize: 26,
    textAlign: 'center',
  },
  promptBody: {
    color: palette.inkMuted,
    ...display,
    fontSize: 17,
    lineHeight: 24,
    textAlign: 'center',
  },
});
