import { Redirect, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { GameChoice, TutorialModel } from '../src/adapters/home-presenter';
import { useCurtain } from '../src/infrastructure/ui/curtain';
import { Icon, IconButton } from '../src/infrastructure/ui/icon-button';
import { SettingsSign } from '../src/infrastructure/ui/settings-sign';
import { column, display, palette, space } from '../src/infrastructure/ui/theme';
import { TutorialOverlay } from '../src/infrastructure/ui/tutorial';
import {
  useGameRoutes,
  useGameSelector,
  useGameTones,
  useHomeScreen,
  useRouteFigure,
  type RouteFigure,
} from '../src/infrastructure/ui/use-home-presenter';
import { WorldMap } from '../src/infrastructure/ui/world-map';
import { ZoneSign } from '../src/infrastructure/ui/zone-sign';

// The game selector map, the MVP view of `HomePresenter` (#169). It is its own route after
// the home screen (S3-11 in #151, a proposal that waits for the team). Since #679 it is the living
// map of the team prototype: one world for each game of the registry, in the order of the
// registry, with the animated landmark that its registry entry names, on a path that climbs from
// the grass. A tap on a world lifts it and opens its zone sign from the bottom: the place, the
// game, its stars, the ribbon «Tu mejor N» or «Niveles N / M», «Jugar», «¿Cómo jugar?» (#187) and
// the global leaderboard of the game (#47). «Jugar» opens the level selector of a game with levels,
// Fit and Sort (#173), and the game route of a game with none, Lines and Merge (#170). The kind of
// the registry entry of each game gives its route (#808), so the map does not branch on the game id.
// At the top: the back button on the left with the total of stars next to it, and the
// achievements (#188) and the settings on the right. The settings sign changes the sound, the
// language and the board figure of the map.
// The map lists the games of the board figure that its route names, by default the hexagon,
// and passes the figure on to the game route (#171). A text that names no figure goes home.
export default function GameSelectorScreen() {
  const figure = useRouteFigure();
  const [revision, setRevision] = useState(0);
  if (figure === undefined) return <Redirect href="/" />;
  return (
    <GameSelector
      key={`${figure.param}/${revision}`}
      figure={figure}
      onSettingsSaved={() => setRevision((count) => count + 1)}
    />
  );
}

// The map of the games of the board figure `figure`. It renders before the saved progress
// arrives, and the hook of the map re-renders it with the records, the levels and the stars
// (#181, #519, #679). The route gives the map a new key for each figure and after each saved
// setting, so a new figure or a new language gets a new presenter.
function GameSelector({
  figure,
  onSettingsSaved,
}: {
  readonly figure: RouteFigure;
  readonly onSettingsSaved: () => void;
}) {
  const view = useGameSelector(figure.figure);
  const lookOf = useGameTones(figure.figure);
  const routeOf = useGameRoutes(figure.figure);
  const home = useHomeScreen(onSettingsSaved);
  const insets = useSafeAreaInsets();
  const [chosen, setChosen] = useState<string | undefined>(undefined);
  const [tutorial, setTutorial] = useState<TutorialModel | undefined>(undefined);
  const [settings, setSettings] = useState(false);
  const zone = view.games.find((game) => game.id === chosen);
  const curtain = useCurtain();
  // The level selector opens at once. The game screen opens under the curtain of hexagons, as the
  // level selector opens a level (#295).
  const open = (game: GameChoice) => {
    const params = { gameId: game.id, figure: figure.param };
    const pathname = routeOf(game.id);
    if (pathname === '/levels/[gameId]') router.push({ pathname, params });
    else curtain.go(() => router.push({ pathname, params }));
  };
  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <WorldMap
        worlds={view.games.map((game) => ({
          key: game.id,
          landmark: lookOf(game.id).landmark,
          place: game.place,
          name: game.name,
          label: `${game.place}, ${game.name}`,
          ...(game.stars === undefined ? {} : { stars: game.stars }),
          ...(game.best === undefined ? {} : { best: `${game.best.label} ${game.best.value}` }),
          selected: game.id === chosen,
          onPress: () => setChosen(game.id),
        }))}
        hud={
          <View style={[styles.hud, { top: insets.top + space.md }]} pointerEvents="box-none">
            <View style={styles.hudRow} pointerEvents="box-none">
              <View style={styles.side}>
                <IconButton
                  icon="back"
                  label={view.back}
                  look="panel"
                  size="sm"
                  onPress={() => router.dismissTo('/')}
                />
                <View
                  accessible
                  accessibilityLabel={`${view.starsLabel} ${view.totalStars}`}
                  style={styles.counter}
                >
                  <Icon name="star" size={24} color={palette.starOn} />
                  <Text style={styles.count}>{view.totalStars}</Text>
                </View>
              </View>
              <View style={styles.side}>
                <IconButton
                  icon="trophy"
                  label={home.view.achievements}
                  look="panel"
                  size="sm"
                  onPress={() => router.push('/achievements')}
                />
                <IconButton
                  icon="gear"
                  label={home.view.settings}
                  look="panel"
                  size="sm"
                  onPress={() => setSettings(true)}
                />
              </View>
            </View>
          </View>
        }
      >
        {zone === undefined ? null : (
          <View
            style={[styles.zone, { bottom: Math.max(space.md, insets.bottom) }]}
            pointerEvents="box-none"
          >
            <ZoneSign
              game={zone}
              play={view.play}
              leaderboard={view.leaderboard}
              close={view.close}
              starsLabel={view.starsLabel}
              onPlay={() => open(zone)}
              {...(zone.tutorial === undefined
                ? {}
                : { onHowToPlay: () => setTutorial(zone.tutorial) })}
              onLeaderboard={() =>
                router.push({
                  pathname: '/leaderboard/[gameId]',
                  params: { gameId: zone.id, figure: figure.param },
                })
              }
              onClose={() => setChosen(undefined)}
            />
          </View>
        )}
      </WorldMap>
      {tutorial === undefined ? null : (
        <TutorialOverlay tutorial={tutorial} onClose={() => setTutorial(undefined)} />
      )}
      {settings ? (
        <SettingsSign
          view={home.view}
          figure={figure.param}
          onChooseFigure={(id) => {
            setSettings(false);
            router.setParams({ figure: id });
          }}
          onChooseLanguage={home.chooseLanguage}
          onChooseSound={home.chooseSound}
          onClose={() => setSettings(false)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: palette.sky,
  },
  // The counter and the buttons stay in the content column on a wide window. An absolute view
  // takes no `alignSelf`, so the full-width bar centers the row of the column.
  hud: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  hudRow: {
    ...column,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: space.md,
  },
  side: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  counter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 40,
    paddingLeft: space.sm,
    paddingRight: space.lg,
    borderRadius: 999,
    backgroundColor: palette.glass,
    marginBottom: 6,
  },
  count: {
    color: palette.white,
    ...display,
    fontSize: 22,
  },
  // The zone sign rises at the bottom, centered and at most as wide as its sign.
  zone: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: space.md,
  },
});
