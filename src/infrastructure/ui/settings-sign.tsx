import { Modal, ScrollView, StyleSheet, View } from 'react-native';

import type { HomeViewModel } from '../../adapters/home-presenter';
import { FigureSelector } from './figure-selector';
import { LanguageSelector } from './language-selector';
import { Signboard } from './signboard';
import { SoundToggle } from './sound-toggle';
import { palette, space } from './theme';

// The settings sign of the home screen and of the map (#679, Settings of the prototype): a wood
// sign «Ajustes» over a veil with the sound (#50), the language (#163) and the board figure (#171).
// The gear button at the top right of each screen opens it, in the place where players of mobile
// games look for it, and its close button and the back gesture close it. A choice of the sound or
// of the language saves it at once. Every text comes from the view model of the home screen.
export function SettingsSign({
  view,
  figure,
  onChooseFigure,
  onChooseLanguage,
  onChooseSound,
  onClose,
}: {
  readonly view: HomeViewModel;
  readonly figure: string;
  readonly onChooseFigure: (id: string) => void;
  readonly onChooseLanguage: (id: string) => void;
  readonly onChooseSound: (muted: boolean) => void;
  readonly onClose: () => void;
}) {
  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <ScrollView style={styles.scrim} contentContainerStyle={styles.center}>
        <Signboard
          title={view.settings}
          close={{ label: view.close, onPress: onClose }}
          style={styles.sign}
        >
          <View accessibilityViewIsModal style={styles.content}>
            {view.sound === undefined ? null : (
              <SoundToggle control={view.sound} onChoose={onChooseSound} />
            )}
            <LanguageSelector
              label={view.language}
              languages={view.languages}
              onChoose={onChooseLanguage}
            />
            <FigureSelector
              label={view.figure}
              figures={view.figures}
              chosen={figure}
              onChoose={onChooseFigure}
            />
          </View>
        </Signboard>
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
    justifyContent: 'center',
    padding: space.lg,
  },
  sign: {
    width: '100%',
    maxWidth: 380,
    alignSelf: 'center',
  },
  content: {
    alignItems: 'center',
    alignSelf: 'stretch',
    gap: space.xl,
  },
});
