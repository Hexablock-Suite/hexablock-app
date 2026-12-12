import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { TutorialModel } from '../../adapters/home-presenter';
import { numberText } from '../../adapters/number-text';
import type { GamePresenter, GameViewModel } from '../../adapters/game-presenter';
import type { Texts } from '../../adapters/texts/text-catalog';
import type { LevelId } from '../../domain/progress/level-id';
import { fittedCellSize } from '../../adapters/board/board-fit';
import type { BoardLayout } from '../../adapters/board/board-layout';
import type { AnimationStep } from '../../adapters/state-mapper';
import { useBoardMotion } from '../board/board-motion';
import { lengthOf } from '../board/move-timing';
import { BoardView } from '../board/board-view';
import type { CellRenderer } from '../board/cell-renderer';
import { useReducedMotion } from '../reduced-motion';
import { ComboSticker, ShakingScreen } from './combo-sticker';
import { ContinueQuestion } from './continue-question';
import { useCountTo } from './count-up';
import { useCurtain } from './curtain';
import { EntryCard, type EntryCardModel } from './entry-card';
import type { MoveControls } from './move-controls';
import type { GameScene } from './game-scenes';
import { Hexi } from './hexi';
import { useHexiMood } from './hexi-mood';
import { PauseSign } from './pause-sign';
import { RefusalSign } from './refusal-sign';
import { clockRunsFor, usePlayClock } from './play-clock';
import { IconButton } from './icon-button';
import { PieceDragArea } from './piece-drag';
import { useScreenServices } from './screen-services';
import { SwipeArea, useBoardPull } from './swipe-area';
import { column, CONTENT_WIDTH, palette, radius, display, space } from './theme';
import { LipButton, ScoreSign } from './wood';

// The largest cell of the board. A cell of 48 is wide enough for a finger.
const LARGEST_CELL = 48;
// The width that the board leaves to the stone platform around it (#678), on both sides.
const PLATFORM_GUTTER = 2 * space.md;
// The size of Hexi at the foot of the board (#679).
const HEXI = 56;

// The width that the board takes in a window of the width `width` (#319). The content column
// fills the window less the side padding of the screen, up to `CONTENT_WIDTH` (#287).
// The stone platform sits inside that column.
function boardWidthIn(width: number): number {
  return Math.min(width - 2 * space.lg, CONTENT_WIDTH) - PLATFORM_GUTTER;
}

export interface GameStageProps<TCellView> {
  // The name of the game, as the game selector shows it.
  readonly title: string;
  readonly presenter: GamePresenter<
    unknown,
    unknown,
    unknown,
    unknown,
    TCellView,
    unknown,
    unknown
  >;
  // The cell renderer, the move controls and the figure layout that the registry chooses
  // for the game.
  readonly renderer: CellRenderer<TCellView>;
  readonly controls: MoveControls<unknown, TCellView, unknown, unknown>;
  readonly layoutOf: (size: number) => BoardLayout<unknown>;
  // The scene of the game behind the stage, from its registry entry (#678).
  readonly scene: GameScene;
  // The texts of the language of the screen, for the move controls (#175).
  readonly texts: Texts;
  // Goes back to the game selector map.
  readonly onBack: () => void;
  // Opens the account screen, when the view model asks the player to sign in (#529).
  readonly onSignIn: () => void;
  // The level that the player chose on the level selector (#173). A game with no levels,
  // or a route that names no level, starts with none.
  readonly levelId?: LevelId;
  // The how-to-play tutorial of the game, which the pause sign opens (#187).
  readonly tutorial?: TutorialModel;
  // The share of free spaces below which Hexi turns nervous, from the registry entry (#679).
  readonly nervousBelow?: number;
  // The entry card of the game, which covers the stage when the first game starts (#295).
  readonly entry?: EntryCardModel;
  // Gets how long the board moves for each new answer, as the answer shows (#293).
  readonly onMotion?: (lengthMs: number) => void;
}

// The stage of the game screen, the MVP view of `GamePresenter` (issue #170, S3-07 in #151).
// `GameScreen`, the game route, renders it with the session
// of its game. It keeps the presenter, the cell renderer and the figure layout that it receives.
// It opens the game of the presenter, with the level of `levelId` when the route names one (#173).
// With a saved game, the view model holds a question, and `ContinueQuestion` shows it over the
// stage. The player continues the saved game, starts a new one or goes back to the map (#530).
// Since #678 the stage follows the game screen of the team prototype: the scene of the game behind
// everything, a bar at the top with a round icon button on the left, the wood score sign in the
// middle and the actions of the controls on the right, then the board on its stone platform and
// the tray of the controls at the foot. While a game is in play, the button on the left is the
// pause, where a mobile player looks for it, and `PauseSign` shows the pause sign of the view model
// over the stage: continue, restart and the way back to the map (#295). With no game in play, as
// after an error, the same place holds the round back button, so the map is always one press away. The stage gives the answers to `onResume()`, `onRestart()` and `onBack`. With the
// `tutorial` of the game, the pause sign also opens the how-to-play tutorial (#187).
// When the stage closes and when the app goes to the background, it calls
// `GamePresenter.onKeep()`, which writes the saved game again with the time of that moment
// (SAV-13, #531). Only layer 4 reads the app state of the platform.
// When the app leaves the foreground, the stage first pauses the game in play through
// `GamePresenter.onPause()`, the path of the pause button (#685). The level clock counts until a
// pause (TIM-04), so the time away does not count, and the player finds the pause sign on return
// and goes on with «continue». The presenter ignores the call for a game that has ended, a game
// that is already paused and a screen with no game in play. Every game with the pause button
// pauses so, Hexa Lines and Hexa Merge too.
// While a timed game is in play, the stage calls `GamePresenter.onTick()` each second, so the time
// of the score sign goes up between two moves (#685). The pause sign, the end of the game, another
// screen on top and the app in the background stop the calls (`usePlayClock`).
// The stage shows each view model that the presenter gives:
// `BoardView` with every space of the board, and the score sign (#678): the score and the best
// score on Hexa Lines and Hexa Merge, and the move count and the time on Hexa Fit and Hexa Sort,
// which have no points (decision of #321, #175). The screen reader reads the sign as one header
// with the name of the game, its number, its lines and the outcome. The board takes the widest
// cell size that fits the content column.
// The message of a move, such as the combo of Hexa Lines (#189), shows as a sticker over the board.
// A screen reader reads it as it comes. Since #294 it pops in and leaves by itself, and it shakes
// the screen when the view model says so (`ComboSticker`, `ShakingScreen`). The number of the score
// sign counts up to each new value (`useCountTo`), and the board draws the pieces of each cleared
// space and the floating «+N» of the points of the move (`useBoardMotion`). With reduced motion on,
// nothing moves: the score and the texts show at once.
// A failed use case shows its text below the board. It names no variant, so it serves every game.
// Since #294 a rejected move shows its text on `RefusalSign` instead, a small wood sign over the
// foot of the board that leaves by itself after 1.5 s, while the board shakes, and plays the sound
// `invalid` through `ScreenServices.invalid()`. The stage knows the rejected move by the shake of
// its animation, which only a rejected move has, so it repeats no rule.
// A request to sign in of the view model (#529, SYN-07) shows its text and a button below the board,
// as the result screens show it. The button calls `onSignIn`.
// The move controls of the game lay out the board with their own parts (#175): the stage gives
// them the view model, the board and `play()`, which gives the intent of the controls
// to `GamePresenter.onMove()` (#405).
// It also gives them `undo()` and `redo()`, which call `GamePresenter.onUndo()` and `onRedo()`
// (#178). So the undo path of the stage names no variant, and each game shows its own buttons.
// Every visible text comes from the presenter or from the texts that the controls get,
// and both read the text catalog (APP-FR-11).
// Since #679 Hexi, the mascot, stands at the bottom left of the board area, over the tray, as in
// the team prototype. Its mood follows the events of each move (`useHexiMood`). It takes no
// press, and the screen reader skips it.
// With the `entry` of the game, `EntryCard` covers the stage when the first game of the screen is
// in play (#295): after the question about a saved game, never over it, and 1.1 s after the curtain
// has uncovered the screen, or until a touch. The pause sign closes the card, as when the app goes
// to the background. The card plays nothing and reads no clock, and the level clock starts with
// the first move, so the card does not count in the time of a level. Restart shows it no more.
// While the card shows, the stage plays no move, as a key of the web would send one.
// Since #291 the player drags a piece of the tray onto the board. The stage gives the controls
// `dragArea()`, which asks `GamePresenter.onPreview()` during the drag, and it draws the preview that
// the controls give on `BoardView`. Since #825 it also gives them `swipeArea()`, so only the stage
// loads the gestures, which run on the UI thread with the animation library.
// Since #293 the stage gives `onMotion` how long the board moves for each new answer, as the answer
// shows, so the route holds the result sign until the last move ends: no wait with the reduced
// motion of the system on. It also hands the same steps to `ScreenServices.playCues()` (#699), so
// the sound of each step plays when the step starts, as the state mapper of the game names it.
// Undo and redo end the motion of the board at once, so the stage also drops the sounds of the
// move that still wait for their step (`dropMoveSounds()`).
export function GameStage<TCellView>({
  title,
  presenter,
  renderer,
  controls,
  layoutOf,
  scene: Scene,
  texts,
  onBack,
  onSignIn,
  levelId,
  tutorial,
  nervousBelow,
  entry,
  onMotion,
}: GameStageProps<TCellView>) {
  const services = useScreenServices();
  const reduced = useReducedMotion();
  const view = useGameViewModel(presenter, levelId, (steps) => {
    onMotion?.(reduced ? 0 : lengthOf(steps));
    services.playCues(steps);
  });
  const undo = () => {
    services.dropMoveSounds();
    void presenter.onUndo();
  };
  const redo = () => {
    services.dropMoveSounds();
    void presenter.onRedo();
  };
  const entryCard = useEntryCard(view, entry !== undefined);
  const curtain = useCurtain();
  const tick = useCallback(() => presenter.onTick(), [presenter]);
  usePlayClock(tick, clockRunsFor(view));
  const mood = useHexiMood(view, nervousBelow);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const coords = view.cells.map(([at]) => at);
  const size = fittedCellSize(coords, layoutOf, boardWidthIn(width), LARGEST_CELL);
  const layout = layoutOf(size);
  const pull = useBoardPull();
  const motion = useBoardMotion(
    view.animation,
    layout,
    {
      cells: view.cells,
      colorOf: renderer.colorOf?.bind(renderer),
      points: view.points,
    },
    { pull, follows: renderer.follows?.bind(renderer) },
    renderer.restsOf?.bind(renderer),
  );
  // The entry card takes every touch, and a key of the web plays nothing while it shows, as in the
  // prototype.
  const play = async (intent: unknown) => {
    if (!entryCard.shown) await presenter.onMove(intent);
  };
  const turn = view.animation?.turn ?? 0;
  // A rejected move shakes the board (#293). Its failure text shows on the refusal sign, with the
  // sound `invalid`, in place of the line below the board (#294).
  const refused = view.animation?.steps.some((step) => step.kind === 'shake') === true;
  const refusal = refused ? view.error : undefined;
  useEffect(() => {
    if (refused) services.invalid();
  }, [turn, refused, services]);
  // The large number of the score sign (#678): the move count of a game that counts its moves,
  // Hexa Fit and Hexa Sort, which have no points, and the score of the others (decision of #321).
  // The view model gives each value only for the games that have it, so the stage compares none.
  // Before the first answer of a use case, the board has no space and the view model has no move
  // count yet, so the sign waits for that answer: a game with no points never shows «Puntos».
  const head = view.moves ?? { label: view.scoreLabel, value: view.score };
  // The number of the sign counts up to each new value, as in the prototype (#294).
  const counted = useCountTo(head.value);
  // The small lines of the score sign: the best score and the time of a timed game.
  const lines = [
    ...(view.best === undefined ? [] : [`${view.best.label} ${numberText(view.best.value)}`]),
    ...(view.time === undefined ? [] : [`${view.time.label} ${view.time.value}`]),
  ];
  return (
    <View
      style={[
        styles.screen,
        { paddingTop: insets.top + space.md, paddingBottom: insets.bottom + space.lg },
      ]}
    >
      <StatusBar style="dark" />
      <Scene />
      <ShakingScreen turn={turn} shake={view.shake === true}>
        <View style={styles.column}>
          <View style={styles.hud}>
            <View style={styles.hudSide}>
              {view.pause === undefined ? (
                <IconButton icon="back" label={view.back} round onPress={onBack} />
              ) : (
                <IconButton
                  icon="pause"
                  label={view.pause.label}
                  round
                  onPress={() => void presenter.onPause()}
                />
              )}
            </View>
            {view.cells.length > 0 && (
              <ScoreSign
                label={[title, head.label, head.value, ...lines, view.outcome].join(', ')}
                scoreLabel={head.label}
                score={counted}
                lines={lines}
              />
            )}
            <View style={[styles.hudSide, styles.hudRight]}>
              {controls.actions?.({
                model: view,
                undo,
                redo,
              })}
            </View>
          </View>
          {controls.render({
            model: view,
            texts,
            layoutOf,
            play: (intent) => void play(intent),
            // The preview of a drag asks the rules through the presenter (#291). While the entry card
            // shows, no drag reaches the board, so the stage asks nothing.
            dragArea: (tray, draw) => (
              <PieceDragArea<unknown, unknown, TCellView>
                tray={tray}
                cellSize={size}
                play={play}
                ask={async (intents) =>
                  entryCard.shown ? undefined : presenter.onPreview(intents)
                }
              >
                {draw}
              </PieceDragArea>
            ),
            swipeArea: (area) => <SwipeArea {...area} pull={pull} cellSize={size} />,
            undo,
            redo,
            board: (onPressSpace, target, preview) => (
              <View style={styles.boardArea}>
                <BoardView
                  cells={view.cells}
                  layout={layout}
                  renderer={renderer}
                  label={view.board}
                  onPressSpace={onPressSpace}
                  ref={target}
                  motion={motion}
                  base
                  preview={preview}
                />
                {view.message === undefined ? null : (
                  <ComboSticker turn={turn} text={view.message} />
                )}
                {refusal === undefined ? null : <RefusalSign key={turn} text={refusal} />}
                <View pointerEvents="none" style={styles.hexi}>
                  <Hexi mood={mood} size={HEXI} />
                </View>
              </View>
            ),
          })}
          {view.error === undefined || refused ? null : (
            <View
              accessible
              accessibilityRole="alert"
              accessibilityLiveRegion="assertive"
              style={styles.error}
            >
              <Text style={styles.errorText}>{view.error}</Text>
            </View>
          )}
          {view.signIn === undefined ? null : (
            <View style={styles.error}>
              <Text accessibilityRole="alert" style={styles.errorText}>
                {view.signIn.text}
              </Text>
              <LipButton label={view.signIn.label} look="panel" onPress={onSignIn} />
            </View>
          )}
        </View>
      </ShakingScreen>
      {entry === undefined || !entryCard.shown ? null : (
        <EntryCard model={entry} waitMs={curtain.revealDelay()} onDone={entryCard.close} />
      )}
      {view.question === undefined ? null : (
        <ContinueQuestion
          question={view.question}
          back={view.back}
          onContinue={() => void presenter.onContinue()}
          onNewGame={() => void presenter.onNewGame()}
          onLeave={onBack}
        />
      )}
      {view.pauseSign === undefined ? null : (
        <PauseSign
          sign={view.pauseSign}
          back={view.back}
          tutorial={tutorial}
          onResume={() => void presenter.onResume()}
          onRestart={() => void presenter.onRestart()}
          onLeave={onBack}
        />
      )}
    </View>
  );
}

// Whether the entry card shows (#295): from the first view model with a game in play, no question
// and no pause sign, until the card closes or the pause sign opens. A screen with no card waits
// for nothing.
function useEntryCard(
  view: GameViewModel<unknown, unknown, unknown>,
  hasCard: boolean,
): { readonly shown: boolean; readonly close: () => void } {
  const [stage, setStage] = useState<'waiting' | 'shown' | 'done'>(hasCard ? 'waiting' : 'done');
  const paused = view.pauseSign !== undefined;
  const inPlay = view.pause !== undefined && view.question === undefined && !paused;
  useEffect(() => {
    if (stage === 'waiting' && inPlay) setStage('shown');
    if (stage === 'shown' && paused) setStage('done');
  }, [stage, inPlay, paused]);
  const close = useCallback(() => setStage('done'), []);
  return { shown: stage === 'shown', close };
}

// The view model that the presenter shows last. The screen attaches as the view of
// the presenter and opens the game, at the level `levelId` when it has one.
// It pauses the game when the app leaves the foreground, and keeps the saved game when the app goes
// to the background (#685). When it closes, it detaches and keeps the saved game.
// `onAnimation` gets the steps of each new animation turn when its view model shows, before
// `GamePresenter` gives a move that ends the game to the result presenter (#293).
function useGameViewModel<TCellView>(
  presenter: GamePresenter<unknown, unknown, unknown, unknown, TCellView, unknown, unknown>,
  levelId: LevelId | undefined,
  onAnimation: (steps: readonly AnimationStep<unknown>[]) => void,
): GameViewModel<unknown, TCellView, unknown> {
  const [model, setModel] = useState(() => presenter.viewModel());
  const animated = useRef(onAnimation);
  useEffect(() => {
    animated.current = onAnimation;
  });
  useEffect(() => {
    let turn: number | undefined;
    presenter.attach({
      show: (next) => {
        if (next.animation !== undefined && next.animation.turn !== turn) {
          turn = next.animation.turn;
          animated.current(next.animation.steps);
        }
        setModel(next);
      },
    });
    void presenter.onOpen(levelId);
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') return;
      void presenter.onPause().then(async () => {
        if (state === 'background') await presenter.onKeep();
      });
    });
    return () => {
      appState.remove();
      presenter.detach();
      void presenter.onKeep();
    };
  }, [presenter, levelId]);
  return model;
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingHorizontal: space.lg,
  },
  // The parts of the stage fill the screen of a phone and stay in the content column
  // on a wide window (#287). The scenery stays outside the column, so it fills the window.
  column: {
    ...column,
    flex: 1,
  },
  // The bar of the game, as the HUD of the team prototype (#678): the round pause button on the
  // left, the score sign in the middle and the actions of the controls on the right. Each side
  // is as wide as the round button, so the sign stays in the middle of the screen.
  hud: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: space.sm,
  },
  hudSide: {
    minWidth: 52,
    flexDirection: 'row',
    gap: 6,
  },
  hudRight: {
    justifyContent: 'flex-end',
  },
  boardArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: space.lg,
  },
  // Hexi stands at the bottom left of the board area, on the tray below it (#679).
  hexi: {
    position: 'absolute',
    left: 0,
    bottom: 0,
  },
  error: {
    alignSelf: 'stretch',
    backgroundColor: palette.panel,
    borderColor: palette.ribbon,
    borderRadius: radius.md,
    borderWidth: 2,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  errorText: {
    color: palette.ribbonDeep,
    ...display,
    fontSize: 16,
    textAlign: 'center',
  },
});
