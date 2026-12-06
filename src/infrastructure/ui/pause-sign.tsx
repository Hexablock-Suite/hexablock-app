import { useState } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';

import type { GameViewModel } from '../../adapters/game-presenter';
import type { TutorialModel } from '../../adapters/home-presenter';
import { Signboard } from './signboard';
import { SoundButton } from './sound-toggle';
import { palette, space } from './theme';
import { TutorialSign } from './tutorial';
import { useHomeScreen } from './use-home-presenter';
import { LipButton } from './wood';

// The pause sign of the game screen (#295): a wood sign over a veil with the button that
// continues the game, the button that restarts it and the way back to the map, which keeps the
// saved game. It also shows the one mute control of the settings (#50) when the root has a sound
// control, the same round sound button as the settings sign (#679). With the `tutorial` of the game, «how to
// play» shows the tutorial in place of the sign, in the same modal, while the game stays paused
// (#187). When the tutorial closes, the pause sign comes back.
// The back gesture of the system closes the tutorial when it is open, and else continues the
// game, as «continue» does.
// Every text comes from the view model, from the label of the map button of the screen, from the
// tutorial of the game and from the home screen view model of the mute control.
// Since #679 it is the wood sign of the prototype with its arched title: «Continue» is the one
// yellow action, and the smaller side actions follow it.
export function PauseSign({
  sign,
  back,
  tutorial,
  onResume,
  onRestart,
  onLeave,
}: {
  readonly sign: NonNullable<GameViewModel<unknown, unknown, unknown>['pauseSign']>;
  readonly back: string;
  readonly tutorial?: TutorialModel;
  readonly onResume: () => void;
  readonly onRestart: () => void;
  readonly onLeave: () => void;
}) {
  const { view, chooseSound } = useHomeScreen();
  const [reading, setReading] = useState(false);
  const closeTutorial = () => setReading(false);
  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={reading ? closeTutorial : onResume}
    >
      <ScrollView style={styles.scrim} contentContainerStyle={styles.center}>
        {reading && tutorial !== undefined ? (
          <TutorialSign tutorial={tutorial} onClose={closeTutorial} />
        ) : (
          <Signboard title={sign.title} titleWidth={280} style={styles.sign}>
            <View accessibilityViewIsModal style={styles.content}>
              <LipButton label={sign.resume} look="sun" onPress={onResume} />
              <LipButton label={sign.restart} look="panel" onPress={onRestart} />
              {tutorial === undefined ? null : (
                <LipButton label={tutorial.title} look="panel" onPress={() => setReading(true)} />
              )}
              <LipButton label={back} look="panel" onPress={onLeave} />
              {view.sound === undefined ? null : (
                <SoundButton control={view.sound} onChoose={chooseSound} />
              )}
            </View>
          </Signboard>
        )}
      </ScrollView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    backgroundColor: palette.scrim,
  },
  center: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.lg,
  },
  sign: {
    width: '100%',
    maxWidth: 380,
  },
  content: {
    alignItems: 'center',
    gap: space.md,
  },
});
