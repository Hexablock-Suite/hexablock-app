import { useEffect, useState, type ReactNode } from 'react';
import { Modal, StyleSheet, Text, View, type AccessibilityActionEvent } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';

import type { MergeIntent } from '../../adapters/merge-move-mapper';
import type { ScreenWay } from '../../adapters/merge-slide-ways';
import type { MergeCellView, MergePayloadView } from '../../adapters/merge-state-mapper';
import type { Texts } from '../../adapters/texts/text-catalog';
import { HexStone } from './hex-stone';
import { IconButton } from './icon-button';
import type { MoveControls, MoveControlsProps } from './move-controls';
import { swipedWay, useSlideKeys } from './slide-input';
import { palette, display, space } from './theme';
import { LipButton, WoodSign } from './wood';

type MergeProps<TCoord> = MoveControlsProps<TCoord, MergeCellView, MergePayloadView, MergeIntent>;

// The handler of the Merge board: a slide moves every tile, so a press on a space plays nothing.
function ignoreSpace(): void {}

// The move controls of Hexa Merge (classes.md decision 14, issue #177). The game registry
// of the composition root chooses them for Merge, with the slides of the board figure.
// A swipe anywhere on the board plays a slide (#292), and on the web the arrow keys and the keys
// Q, E, Z and C play one. Each plays the way nearest to its own angle: six ways on the hexagon,
// four on the square. Each slide sends a `MergeIntent` with the compass name of its way through
// `GamePresenter.onMove()`. `MergeMoveMapper` of layer 3 gives the domain move of that way, so
// the controls name no class of the variant (#405).
// Since #678, as in the team prototype, no ring of slide buttons sits below the board. So a screen
// reader can still play, the board is one accessible element with one accessibility action for
// each way, named by the compass name of the way and labeled with its text of the catalog, such as
// «Deslizar al este»: a screen reader lists the actions and plays the chosen slide.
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

// The board, which takes the swipe and the accessibility actions, and the prompt of the target
// tile.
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
      <SwipeArea
        ways={ways}
        label={model.board}
        actionLabel={(way) => texts[`play.merge.slide.${way.compass}`]}
        onSwipe={slide}
      >
        {board(ignoreSpace)}
      </SwipeArea>
      <TargetPrompt visible={prompting} texts={texts} onContinue={() => setClosed(true)} />
    </>
  );
}

interface SwipeAreaProps {
  readonly ways: readonly ScreenWay[];
  // The accessible name of the board.
  readonly label: string;
  // The text of the catalog that names the slide of `way`.
  readonly actionLabel: (way: ScreenWay) => string;
  readonly onSwipe: (way: ScreenWay) => void;
  readonly children: ReactNode;
}

// The area of the board that takes a swipe (issue #292). When the finger lifts, the swipe gives
// the way nearest to its angle to `onSwipe`. A swipe shorter than the threshold, or a gesture
// that the system cancels, plays nothing. The callback runs on the JS thread, because it plays
// a move through the presenter. The gesture needs `GestureHandlerRootView` around the app.
// Since #678 the area is also one accessible element named `label`, with one accessibility action
// for each way: the action of a way gives that way to `onSwipe`, as a swipe would.
function SwipeArea({ ways, label, actionLabel, onSwipe, children }: SwipeAreaProps) {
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
      <View
        testID="merge-swipe-area"
        accessible
        accessibilityLabel={label}
        accessibilityActions={ways.map((way) => ({ name: way.compass, label: actionLabel(way) }))}
        onAccessibilityAction={(event: AccessibilityActionEvent) => {
          const way = ways.find(({ compass }) => compass === event.nativeEvent.actionName);
          if (way !== undefined) onSwipe(way);
        }}
        style={styles.swipeArea}
      >
        {children}
      </View>
    </GestureDetector>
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
  // onto the score bar.
  swipeArea: {
    flex: 1,
    alignSelf: 'stretch',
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
