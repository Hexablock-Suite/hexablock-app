import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { TutorialModel } from '../../adapters/home-presenter';
import type { GamePresenter, GameViewModel } from '../../adapters/game-presenter';
import type { Texts } from '../../adapters/texts/text-catalog';
import type { LevelId } from '../../domain/progress/level-id';
import { fittedCellSize } from '../../adapters/board/board-fit';
import type { BoardLayout } from '../../adapters/board/board-layout';
import { useBoardMotion } from '../board/board-motion';
import { BoardView } from '../board/board-view';
import type { CellRenderer } from '../board/cell-renderer';
import { ContinueQuestion } from './continue-question';
import type { MoveControls } from './move-controls';
import type { GameScene } from './game-scenes';
import { PauseSign } from './pause-sign';
import { column, CONTENT_WIDTH, lip, palette, radius, display, shadow, space } from './theme';
import { LipButton, WoodSign } from './wood';

// The largest cell of the board. A cell of 48 is wide enough for a finger.
const LARGEST_CELL = 48;
// The wood frame of the board and the dark face inside it.
const FRAME = 6;
const FACE = space.md;
// The width that the board loses to the frame and the face.
const FRAME_GUTTER = 2 * (FRAME + FACE);

// The width that the board takes in a window of the width `width` (#319). The content column
// fills the window less the side padding of the screen, up to `CONTENT_WIDTH` (#287).
// The frame and the face sit inside that column.
function boardWidthIn(width: number): number {
  return Math.min(width - 2 * space.lg, CONTENT_WIDTH) - FRAME_GUTTER;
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
}

// The stage of the game screen, the MVP view of `GamePresenter` (issue #170, S3-07 in #151,
// a proposal that waits for the team). `GameScreen`, the game route, renders it with the session
// of its game. It keeps the presenter, the cell renderer and the figure layout that it receives.
// It opens the game of the presenter, with the level of `levelId` when the route names one (#173).
// With a saved game, the view model holds a question, and `ContinueQuestion` shows it over the
// stage. The player continues the saved game, starts a new one or goes back to the map (#530).
// While a game is in play, a pause button sits next to the map button, and `PauseSign` shows the
// pause sign of the view model over the stage: continue, restart and the way back to the map
// (#295). The stage gives the answers to `onResume()`, `onRestart()` and `onBack`. With the
// `tutorial` of the game, the pause sign also opens the how-to-play tutorial (#187).
// When the stage closes and when the app goes to the background, it calls
// `GamePresenter.onKeep()`, which writes the saved game again with the time of that moment
// (SAV-13, #531). Only layer 4 reads the app state of the platform.
// The stage shows each view model that the presenter gives:
// `BoardView` with every space of the board, the score, the time of a timed game (#175)
// and the outcome. The board takes the widest cell size that fits the content column.
// The message of a move, such as the combo of Hexa Lines (#189), shows below the status sign
// until the next answer. A screen reader reads it as it comes.
// A failed use case shows its text below the board. It names no variant, so it serves every game.
// A request to sign in of the view model (#529, SYN-07) shows its text and a button below the board,
// as the result screens show it. The button calls `onSignIn`.
// The move controls of the game lay out the board with their own parts (#175): the stage gives
// them the view model, the board and `play()`, which gives the intent of the controls
// to `GamePresenter.onMove()` (#405).
// It also gives them `undo()` and `redo()`, which call `GamePresenter.onUndo()` and `onRedo()`
// (#178). So the undo path of the stage names no variant, and each game shows its own buttons.
// Every visible text comes from the presenter or from the texts that the controls get,
// and both read the text catalog (APP-FR-11).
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
}: GameStageProps<TCellView>) {
  const view = useGameViewModel(presenter, levelId);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const coords = view.cells.map(([at]) => at);
  const size = fittedCellSize(coords, layoutOf, boardWidthIn(width), LARGEST_CELL);
  const layout = layoutOf(size);
  const motion = useBoardMotion(view.animation, layout);
  return (
    <View
      style={[
        styles.screen,
        { paddingTop: insets.top + space.md, paddingBottom: insets.bottom + space.xl },
      ]}
    >
      <StatusBar style="dark" />
      <Scene />
      <View style={styles.column}>
        <View style={styles.top}>
          <LipButton label={view.back} look="panel" onPress={onBack} />
          {view.pause === undefined ? null : (
            <LipButton
              label={view.pause.label}
              look="panel"
              onPress={() => void presenter.onPause()}
            />
          )}
        </View>
        <WoodSign style={styles.titleSign}>
          <Text accessibilityRole="header" style={styles.title}>
            {title}
          </Text>
        </WoodSign>
        <WoodSign style={styles.statusSign}>
          <View style={styles.status}>
            <View accessible style={styles.score}>
              <Text style={styles.scoreLabel}>{view.scoreLabel}</Text>
              <Text style={styles.scoreValue}>{view.score}</Text>
            </View>
            {view.time === undefined ? null : (
              <View accessible testID="play-time" style={styles.score}>
                <Text style={styles.scoreLabel}>{view.time.label}</Text>
                <Text style={styles.scoreValue}>{view.time.value}</Text>
              </View>
            )}
            <Text accessibilityLiveRegion="polite" style={styles.outcome}>
              {view.outcome}
            </Text>
          </View>
        </WoodSign>
        {view.message === undefined ? null : (
          <Text accessibilityLiveRegion="polite" testID="play-message" style={styles.message}>
            {view.message}
          </Text>
        )}
        {controls.render({
          model: view,
          texts,
          layoutOf,
          play: (intent) => void presenter.onMove(intent),
          undo: () => void presenter.onUndo(),
          redo: () => void presenter.onRedo(),
          board: (onPressSpace, target) => (
            <View style={styles.boardArea}>
              <View style={styles.frame}>
                <View style={styles.face}>
                  <BoardView
                    cells={view.cells}
                    layout={layout}
                    renderer={renderer}
                    label={view.board}
                    onPressSpace={onPressSpace}
                    ref={target}
                    motion={motion}
                  />
                </View>
              </View>
            </View>
          ),
        })}
        {view.error === undefined ? null : (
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

// The view model that the presenter shows last. The screen attaches as the view of
// the presenter and opens the game, at the level `levelId` when it has one.
// It keeps the saved game when the app goes to the background. When it closes, it detaches and
// keeps the saved game.
function useGameViewModel<TCellView>(
  presenter: GamePresenter<unknown, unknown, unknown, unknown, TCellView, unknown, unknown>,
  levelId: LevelId | undefined,
): GameViewModel<unknown, TCellView, unknown> {
  const [model, setModel] = useState(() => presenter.viewModel());
  useEffect(() => {
    presenter.attach({ show: setModel });
    void presenter.onOpen(levelId);
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'background') void presenter.onKeep();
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
    backgroundColor: palette.sky,
  },
  // The parts of the stage fill the screen of a phone and stay in the content column
  // on a wide window (#287). The scenery stays outside the column, so it fills the window.
  column: {
    ...column,
    flex: 1,
  },
  // The map button on the left and the pause button on the right (#295).
  top: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  titleSign: {
    alignSelf: 'center',
    marginTop: space.md,
  },
  title: {
    color: palette.ink,
    ...display,
    fontSize: 26,
    textAlign: 'center',
  },
  statusSign: {
    alignSelf: 'stretch',
    marginTop: space.lg,
  },
  status: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
  },
  score: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: space.sm,
  },
  scoreLabel: {
    color: palette.inkMuted,
    ...display,
    fontSize: 13,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  scoreValue: {
    color: palette.ink,
    ...display,
    fontSize: 28,
    fontVariant: ['lining-nums', 'tabular-nums'],
  },
  outcome: {
    flexShrink: 1,
    color: palette.ink,
    ...display,
    fontSize: 17,
    textAlign: 'right',
  },
  boardArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: space.lg,
  },
  frame: {
    backgroundColor: palette.wood,
    borderRadius: radius.lg,
    padding: FRAME,
    boxShadow: `0 ${lip.md}px 0 ${palette.woodDark}, ${shadow.sign}`,
  },
  face: {
    backgroundColor: palette.woodDark,
    borderRadius: radius.md,
    padding: FACE,
  },
  message: {
    alignSelf: 'center',
    color: palette.ribbonDeep,
    ...display,
    fontSize: 24,
    textAlign: 'center',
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
