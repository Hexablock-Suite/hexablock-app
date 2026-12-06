import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { GameChoice } from '../../src/adapters/home-presenter';
import { GameId } from '../../src/domain/shared/game-id';
import { useCurtain } from '../../src/infrastructure/ui/curtain';
import { Hexi } from '../../src/infrastructure/ui/hexi';
import { LevelTile } from '../../src/infrastructure/ui/level-tile';
import { Scenery } from '../../src/infrastructure/ui/scenery';
import { Signboard } from '../../src/infrastructure/ui/signboard';
import { column, display, palette, radius, space } from '../../src/infrastructure/ui/theme';
import { TopBar } from '../../src/infrastructure/ui/top-bar';
import {
  useFigureShapes,
  useGameTones,
  useHomePresenter,
  useRouteFigure,
  type RouteFigure,
} from '../../src/infrastructure/ui/use-home-presenter';
import { levelRouteIds } from '../../src/infrastructure/route-ids';
import { useLevelSelector } from '../../src/infrastructure/ui/use-level-selector';

// The longer side of the tile of a level.
const TILE = 72;

// The level selector, the MVP view of `LevelSelectorPresenter` (#173, APP-FR-02). The map opens
// it for a game with levels, Fit and Sort, with the id of the game and the text of the board
// figure. Since #679 it follows the level selector of the team prototype: a wood sign on posts
// with the place of the world as its arched title and the game below it, a grid of level tiles in
// the shape of the figure, and Hexi in the color of the game below the sign. Each tile shows its
// level as completed, open or locked, with the stars of a completed level, and the open level
// breathes. A press on a level that is not locked opens the game route with the id of the level,
// under the curtain of hexagons (#295), and a locked level does not start.
// A completed level also shows a small button that opens the leaderboard of that level (#47). The
// route of that board gets the number that the tile shows, so both screens name the level alike
// (#482).
// After the levels, a section with its own header lists each unavailable level of the game (#307):
// the backend keeps the level, but the level breaks a rule. Its row names the level by its id,
// says that it is not available and is disabled, as a locked row is. It has no leaderboard button.
// The screen shows a loading text until the first answer, the text of no levels when the figure
// has none, and the text of a failed read as an alert. The back button at the top left goes back
// to the map of the figure. Every visible text comes from the text catalog (APP-FR-11).
// A text that names no figure goes home. An id that names no game of the figure goes back
// to the map of the figure.
export default function LevelSelectorScreen() {
  const { gameId } = useLocalSearchParams<{ gameId: string }>();
  const figure = useRouteFigure();
  const games = useHomePresenter(figure?.figure).gameSelector().games;
  if (figure === undefined) return <Redirect href="/" />;
  const game = games.find((choice) => choice.id === gameId);
  if (game === undefined) {
    return <Redirect href={{ pathname: '/map', params: { figure: figure.param } }} />;
  }
  return <LevelSelector key={`${figure.param}/${game.id}`} game={game} figure={figure} />;
}

// The pages of this route that the web export renders, one for each game with levels (#287).
// Expo Router calls it at build time when `web.output` is `static`.
export function generateStaticParams(): { gameId: string }[] {
  return levelRouteIds().map((gameId) => ({ gameId }));
}

// The levels of one game on one board figure. The presenter lives as long as the screen.
function LevelSelector({
  game,
  figure,
}: {
  readonly game: GameChoice;
  readonly figure: RouteFigure;
}) {
  const view = useLevelSelector(GameId.of(game.id), figure.figure);
  const shape = useFigureShapes()(figure.param, TILE);
  const look = useGameTones(figure.figure)(game.id);
  const insets = useSafeAreaInsets();
  const curtain = useCurtain();
  const toBoard = (levelId: string, levelNumber?: number) =>
    router.push({
      pathname: '/leaderboard/[gameId]',
      params: { gameId: game.id, figure: figure.param, levelId, levelNumber },
    });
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
          back={{
            label: view.back,
            onPress: () => router.dismissTo({ pathname: '/map', params: { figure: figure.param } }),
          }}
        />
        <View style={styles.body}>
          <Signboard title={game.place} titleWidth={260} titleSize={28} posts style={styles.sign}>
            <Text style={styles.game}>{game.name}</Text>
            <Text accessibilityRole="header" style={styles.listTitle}>
              {view.title}
            </Text>
            {view.loading === undefined ? null : (
              <Text accessibilityLiveRegion="polite" style={styles.note}>
                {view.loading}
              </Text>
            )}
            {view.empty === undefined ? null : <Text style={styles.note}>{view.empty}</Text>}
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
            <View style={styles.grid}>
              {view.levels.map((level) => (
                <LevelTile
                  key={level.id}
                  level={level}
                  shape={shape}
                  tone={look.tone}
                  {...(level.leaderboard === undefined
                    ? {}
                    : { leaderboardLabel: level.leaderboard })}
                  onStart={() =>
                    curtain.go(() =>
                      router.push({
                        pathname: '/game/[gameId]',
                        params: { gameId: game.id, figure: figure.param, levelId: level.id },
                      }),
                    )
                  }
                  onBoard={() => toBoard(level.id, level.levelNumber)}
                />
              ))}
            </View>
            {view.unavailable === undefined ? null : (
              <View style={styles.section}>
                <Text accessibilityRole="header" style={styles.sectionTitle}>
                  {view.unavailable.title}
                </Text>
                {view.unavailable.levels.map((level) => (
                  <View
                    key={level.id}
                    accessible
                    accessibilityState={{ disabled: true }}
                    style={styles.unavailable}
                  >
                    <Text style={styles.unavailableName}>{level.name}</Text>
                    <Text style={styles.unavailableStatus}>{level.status}</Text>
                  </View>
                ))}
              </View>
            )}
          </Signboard>
          <View style={styles.hexi}>
            <Hexi size={84} color={look.tone} />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: palette.sky,
  },
  // The sign fills the screen of a phone and stays in the content column on a wide window.
  content: {
    ...column,
    flexGrow: 1,
    paddingHorizontal: space.lg,
  },
  body: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sign: {
    width: '100%',
    maxWidth: 380,
  },
  game: {
    color: palette.ink,
    ...display,
    fontSize: 14,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  listTitle: {
    color: palette.inkMuted,
    ...display,
    fontSize: 13,
    letterSpacing: 0.6,
    marginTop: space.xs,
    textTransform: 'uppercase',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    columnGap: space.sm,
    rowGap: space.md,
    marginTop: space.lg,
    maxWidth: 3 * 84 + 2 * space.sm,
  },
  // The section of the unavailable levels starts below the grid, after a rule.
  section: {
    alignSelf: 'stretch',
    borderTopColor: palette.trim,
    borderTopWidth: 2,
    marginTop: space.lg,
    paddingTop: space.sm,
  },
  sectionTitle: {
    color: palette.woodDark,
    ...display,
    fontSize: 17,
    marginBottom: space.xs,
    textAlign: 'center',
  },
  unavailable: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: space.md,
    paddingVertical: space.xs,
    opacity: 0.6,
  },
  unavailableName: {
    color: palette.ink,
    ...display,
    fontSize: 15,
  },
  unavailableStatus: {
    color: palette.inkMuted,
    ...display,
    fontSize: 13,
  },
  note: {
    color: palette.inkMuted,
    ...display,
    fontSize: 16,
    paddingVertical: space.sm,
    textAlign: 'center',
  },
  error: {
    alignSelf: 'stretch',
    marginTop: space.sm,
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
  hexi: {
    marginTop: space.lg,
  },
});
