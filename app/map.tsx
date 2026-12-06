import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { GameChoice, TutorialModel } from '../src/adapters/home-presenter';
import type { CellShape } from '../src/adapters/board/board-layout';
import { FigureStone } from '../src/infrastructure/ui/figure-stone';
import { Scenery } from '../src/infrastructure/ui/scenery';
import { IconButton } from '../src/infrastructure/ui/icon-button';
import { TopBar } from '../src/infrastructure/ui/top-bar';
import { TutorialOverlay } from '../src/infrastructure/ui/tutorial';
import { column, palette, display, space, type WorldTone } from '../src/infrastructure/ui/theme';
import {
  useFigureShapes,
  useGameLevels,
  useGameSelector,
  useGameTones,
  useHomePresenter,
  useRouteFigure,
  type RouteFigure,
} from '../src/infrastructure/ui/use-home-presenter';
import { WoodSign } from '../src/infrastructure/ui/wood';

// The longer side of the stone of a world.
const STONE = 84;

// The game selector map, the MVP view of `HomePresenter` (#169). It is its own route after
// the home screen (S3-11 in #151, a proposal that waits for the team). It shows one world for
// each game of the registry, in the order of the registry, on a path that climbs from the grass.
// A tap on a world opens the level selector of a game with levels, Fit and Sort (#173),
// and the game route of a game with none, Lines and Merge (#170). The button below each world
// opens the global leaderboard of its game (#47). The «how to play» button of each world opens
// the tutorial of its game over the map, with no new route (#187). Since #678 the trophy at the
// top right opens the achievements (#188), where the map of the team prototype has it. The registry entry of each
// game says whether it has levels, so the map does not branch on the game id.
// The map lists the games of the board figure that its route names, by default the hexagon,
// and passes the figure on to the game route (#171). A text that names no figure goes home.
export default function GameSelectorScreen() {
  const figure = useRouteFigure();
  if (figure === undefined) return <Redirect href="/" />;
  return <GameSelector key={figure.param} figure={figure} />;
}

// The map of the games of the board figure `figure`. It renders before the saved progress
// arrives, and the hook of the map re-renders it with the records (#181, #519).
// The route gives the map a new key for each figure, so a new figure gets a new presenter.
function GameSelector({ figure }: { readonly figure: RouteFigure }) {
  const view = useGameSelector(figure.figure);
  const { achievements } = useHomePresenter(figure.figure).home();
  const toneOf = useGameTones(figure.figure);
  const hasLevels = useGameLevels(figure.figure);
  const stone = useFigureShapes()(figure.param, STONE);
  const insets = useSafeAreaInsets();
  const [tutorial, setTutorial] = useState<TutorialModel | undefined>(undefined);
  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <Scenery />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + space.md, paddingBottom: insets.bottom + space.xxl },
        ]}
      >
        <TopBar
          title={view.title}
          back={{ label: view.back, onPress: () => router.dismissTo('/') }}
          right={
            <IconButton
              icon="trophy"
              label={achievements}
              look="panel"
              size="sm"
              onPress={() => router.push('/achievements')}
            />
          }
        />
        <View style={styles.path}>
          {view.games.map((game, position) => (
            <World
              key={game.id}
              game={game}
              tone={toneOf(game.id)}
              shape={stone}
              figure={figure.param}
              hasLevels={hasLevels(game.id)}
              leaderboard={view.leaderboard}
              position={position}
              onHowToPlay={setTutorial}
            />
          ))}
        </View>
      </ScrollView>
      {tutorial === undefined ? null : (
        <TutorialOverlay tutorial={tutorial} onClose={() => setTutorial(undefined)} />
      )}
    </View>
  );
}

// One world of the map: the stone of the game and its sign with the name and the place.
// The sign also shows the saved high score of the game when the device keeps one (#181).
// The stone has `shape`, the shape of the board figure of the map (#297, APP-FR-16).
// The stone takes `tone`, the colors that the registry entry of the game declares, so a game
// keeps its color on every figure (#298).
// The worlds take turns on the left and on the right side of the path by their place in the
// list, not by the game. So the path keeps its zig-zag when a figure has no entry for a game.
// A tap opens the game on the board figure whose text is `figure`: the level selector of a game
// with levels (#173), or else the game route. The button `leaderboard` below the world opens the
// global leaderboard of the game (#47). It is not inside the world button, so each button keeps
// its own name. The button «how to play» below it gives the tutorial of the game to `onHowToPlay`
// (#187). A game with no tutorial in the catalog shows no such button.
function World({
  game,
  tone,
  shape,
  figure,
  hasLevels,
  leaderboard,
  position,
  onHowToPlay,
}: {
  readonly game: GameChoice;
  readonly tone: WorldTone;
  readonly shape: CellShape;
  readonly figure: string;
  readonly hasLevels: boolean;
  readonly leaderboard: string;
  readonly position: number;
  readonly onHowToPlay: (tutorial: TutorialModel) => void;
}) {
  const { tutorial } = game;
  const params = { gameId: game.id, figure };
  return (
    <View testID="world" style={[styles.world, position % 2 === 0 ? styles.left : styles.right]}>
      <Pressable
        accessibilityRole="button"
        onPress={() =>
          router.push(
            hasLevels
              ? { pathname: '/levels/[gameId]', params }
              : { pathname: '/game/[gameId]', params },
          )
        }
        style={styles.worldButton}
      >
        {({ pressed }) => (
          <>
            <FigureStone shape={shape} colors={tone} pressed={pressed} />
            <WoodSign style={styles.worldSign}>
              <Text style={styles.name}>{game.name}</Text>
              <Text style={styles.place}>{game.place}</Text>
              {game.highScore === undefined ? null : (
                <Text style={styles.record}>{game.highScore}</Text>
              )}
            </WoodSign>
          </>
        )}
      </Pressable>
      <View style={styles.worldActions}>
        <IconButton
          icon="podium"
          label={leaderboard}
          look="panel"
          size="sm"
          onPress={() => router.push({ pathname: '/leaderboard/[gameId]', params })}
        />
        {tutorial === undefined ? null : (
          <IconButton
            icon="help"
            label={tutorial.title}
            look="panel"
            size="sm"
            onPress={() => onHowToPlay(tutorial)}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: palette.sky,
  },
  // The path of the worlds fills the screen of a phone and stays in the content column
  // on a wide window, so the worlds keep their zig-zag near the center.
  content: {
    ...column,
    flexGrow: 1,
    paddingHorizontal: space.lg,
  },
  path: {
    flexGrow: 1,
    flexDirection: 'column-reverse',
    gap: space.sm,
    marginTop: space.xl,
  },
  world: {
    alignItems: 'center',
    gap: space.xs,
    width: 148,
  },
  worldButton: {
    alignItems: 'center',
    alignSelf: 'stretch',
    gap: space.xs,
  },
  left: {
    alignSelf: 'flex-start',
  },
  right: {
    alignSelf: 'flex-end',
  },
  worldSign: {
    alignSelf: 'stretch',
  },
  // The leaderboard and the tutorial of a world, as two small icon buttons side by side (#678).
  worldActions: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: space.sm,
  },
  name: {
    color: palette.ink,
    ...display,
    fontSize: 18,
    textAlign: 'center',
  },
  place: {
    color: palette.inkMuted,
    ...display,
    fontSize: 12,
    letterSpacing: 0.6,
    textAlign: 'center',
    textTransform: 'uppercase',
  },
  record: {
    color: palette.ink,
    ...display,
    fontSize: 12,
    textAlign: 'center',
  },
});
