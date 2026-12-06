import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FallingTiles } from '../src/infrastructure/ui/falling-tiles';
import { Hexi } from '../src/infrastructure/ui/hexi';
import { IconButton } from '../src/infrastructure/ui/icon-button';
import { Logo } from '../src/infrastructure/ui/logo';
import { Scenery } from '../src/infrastructure/ui/scenery';
import { SettingsSign } from '../src/infrastructure/ui/settings-sign';
import { useCurtain } from '../src/infrastructure/ui/curtain';
import { column, display, palette, space } from '../src/infrastructure/ui/theme';
import { TopBar } from '../src/infrastructure/ui/top-bar';
import { useFigureShapes, useHomeScreen } from '../src/infrastructure/ui/use-home-presenter';
import { LipButton } from '../src/infrastructure/ui/wood';

// The widest logo, and the height below which the mascot gets smaller.
const LOGO_WIDTH = 360;
const SHORT_SCREEN = 700;

// The home screen, the MVP view of `HomePresenter` (#169). Since #679 it follows the home screen of
// the team prototype: the sticker logo with pieces that fall behind it, Hexi, the mascot, in its
// happy mood, and at the bottom, in reach of the thumb, the hint «Toca para jugar» over the one
// yellow action «Jugar», which opens the game selector map on its own route (S3-11 in #151).
// The account (#45) and the gear of the settings sit at the top right, where players of mobile
// games look for them, as small icon buttons on the top bar of #678. The achievements (#188) open
// from the top right of the map, as in the prototype. The gear opens the settings sign, which
// holds the sound (#50), the language (#163) and the board figure (#171). A choice of a language
// or of the sound saves it, and the screen redraws.
// The content scrolls on a short screen, so every button stays in reach (#163).
// The player chooses the figure in the settings sign, and the hexagon, the first figure,
// is chosen when the screen opens. The play button passes the text of the chosen figure
// to the map, so the map lists the games of that figure. The map opens under the curtain of
// hexagons (#295).
// The falling pieces take the shape of the chosen figure (#297, APP-FR-16).
// Every visible text comes from the text catalog through the presenter (APP-FR-11).
export default function HomeScreen() {
  const { view, chooseLanguage, chooseSound } = useHomeScreen();
  const [figure, setFigure] = useState(view.figures[0]?.id ?? '');
  const [settings, setSettings] = useState(false);
  const shapeOf = useFigureShapes();
  const insets = useSafeAreaInsets();
  const curtain = useCurtain();
  const { width, height } = useWindowDimensions();
  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <Scenery />
      <FallingTiles shapeOf={(size) => shapeOf(figure, size)} />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + space.md, paddingBottom: insets.bottom + space.xxl },
        ]}
      >
        <View style={styles.bar}>
          <TopBar
            right={
              <>
                <IconButton
                  icon="user"
                  label={view.account}
                  look="panel"
                  size="sm"
                  onPress={() => router.push('/account')}
                />
                <IconButton
                  icon="gear"
                  label={view.settings}
                  look="panel"
                  size="sm"
                  onPress={() => setSettings(true)}
                />
              </>
            }
          />
        </View>
        <Logo
          title={view.title}
          brand={view.brand}
          suite={view.suite}
          width={Math.min(width - 2 * space.lg, LOGO_WIDTH)}
        />
        <Hexi size={height < SHORT_SCREEN ? 110 : 150} />
        <View style={styles.cta}>
          <Text style={styles.hint}>{view.tapToPlay}</Text>
          <LipButton
            label={view.play}
            look="sun"
            onPress={() => curtain.go(() => router.push({ pathname: '/map', params: { figure } }))}
          />
        </View>
      </ScrollView>
      {settings ? (
        <SettingsSign
          view={view}
          figure={figure}
          onChooseFigure={setFigure}
          onChooseLanguage={chooseLanguage}
          onChooseSound={chooseSound}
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
  // The content fills a tall screen, and it scrolls on a screen that is too short for it.
  // It stays in the content column on a wide window.
  content: {
    ...column,
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.lg,
    paddingHorizontal: space.lg,
  },
  // The top bar spans the content column, above the logo.
  bar: {
    alignSelf: 'stretch',
  },
  cta: {
    alignItems: 'center',
    gap: space.md,
  },
  hint: {
    color: palette.ink,
    ...display,
    fontSize: 14,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
});
