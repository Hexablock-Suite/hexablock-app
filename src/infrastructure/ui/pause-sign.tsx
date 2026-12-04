import { Modal, StyleSheet, Text, View } from 'react-native';

import type { GameViewModel } from '../../adapters/game-presenter';
import { SoundToggle } from './sound-toggle';
import { palette, serif, space } from './theme';
import { useHomeScreen } from './use-home-presenter';
import { LipButton, WoodSign } from './wood';

// The pause sign of the game screen (#295): a wood sign over a veil with the button that
// continues the game, the button that restarts it and the way back to the map, which keeps the
// saved game. It also shows the one mute control of the settings (#50) when the root has a sound
// control, with the same switch as the home screen. «How to play» joins the sign with #187.
// The back gesture of the system continues the game, as «continue» does.
// Every text comes from the view model, from the label of the map button of the screen and from
// the home screen view model of the mute control.
export function PauseSign({
  sign,
  back,
  onResume,
  onRestart,
  onLeave,
}: {
  readonly sign: NonNullable<GameViewModel<unknown, unknown, unknown>['pauseSign']>;
  readonly back: string;
  readonly onResume: () => void;
  readonly onRestart: () => void;
  readonly onLeave: () => void;
}) {
  const { view, chooseSound } = useHomeScreen();
  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={onResume}>
      <View style={styles.scrim}>
        <WoodSign style={styles.sign}>
          <View accessibilityViewIsModal style={styles.content}>
            <Text accessibilityRole="header" style={styles.title}>
              {sign.title}
            </Text>
            <LipButton label={sign.resume} look="sun" onPress={onResume} />
            <LipButton label={sign.restart} look="panel" onPress={onRestart} />
            <LipButton label={back} look="panel" onPress={onLeave} />
            {view.sound === undefined ? null : (
              <SoundToggle control={view.sound} onChoose={chooseSound} />
            )}
          </View>
        </WoodSign>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.lg,
    backgroundColor: palette.scrim,
  },
  sign: {
    width: '100%',
    maxWidth: 360,
  },
  content: {
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
  },
  title: {
    color: palette.ink,
    fontFamily: serif,
    fontSize: 26,
    textAlign: 'center',
  },
});
