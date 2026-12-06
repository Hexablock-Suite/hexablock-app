import { useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';

import type { TutorialModel } from '../../adapters/home-presenter';
import { Signboard } from './signboard';
import { palette, display, space } from './theme';
import { LipButton } from './wood';

// The how-to-play tutorial of one game (#187): a wood sign with the title, the name of the game
// and one step at a time, with the number of the step. «Next» shows the next step, and on the
// last step the main button says «done» and closes the tutorial. «Skip» closes it at any step.
// The step on screen is visual state only: the tutorial changes no game and opens on request,
// so the app keeps no «seen» state. Every text comes from the `TutorialModel` of the game.
// `TutorialOverlay` shows the sign over a veil, as the map opens it. The pause sign shows the
// sign inside its own modal (#295), so the system never holds two modals at once.
// Since #679 it is the wood sign of the prototype with its arched title, and «skip» is its close
// button at the top right.
export function TutorialSign({
  tutorial,
  onClose,
}: {
  readonly tutorial: TutorialModel;
  readonly onClose: () => void;
}) {
  const [step, setStep] = useState(0);
  const last = step >= tutorial.steps.length - 1;
  return (
    <Signboard
      title={tutorial.title}
      titleWidth={260}
      close={{ label: tutorial.skip, onPress: onClose }}
      style={styles.sign}
    >
      <View accessibilityViewIsModal style={styles.content}>
        <Text style={styles.game}>{tutorial.game}</Text>
        <Text style={styles.count}>
          {step + 1} / {tutorial.steps.length}
        </Text>
        <Text accessibilityLiveRegion="polite" style={styles.step}>
          {tutorial.steps[step]}
        </Text>
        <LipButton
          label={last ? tutorial.done : tutorial.next}
          look="sun"
          onPress={last ? onClose : () => setStep(step + 1)}
        />
      </View>
    </Signboard>
  );
}

// The tutorial over a veil, in its own modal. The back gesture of the system closes it, as
// «skip» does.
export function TutorialOverlay({
  tutorial,
  onClose,
}: {
  readonly tutorial: TutorialModel;
  readonly onClose: () => void;
}) {
  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.scrim}>
        <TutorialSign tutorial={tutorial} onClose={onClose} />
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
    maxWidth: 380,
  },
  content: {
    alignItems: 'center',
    alignSelf: 'stretch',
    gap: space.md,
  },
  game: {
    color: palette.inkMuted,
    ...display,
    fontSize: 14,
    letterSpacing: 0.6,
    textAlign: 'center',
    textTransform: 'uppercase',
  },
  count: {
    color: palette.woodDark,
    ...display,
    fontSize: 14,
  },
  // The step keeps a minimum height, so the buttons stay in place from one step to the next.
  step: {
    alignSelf: 'stretch',
    minHeight: 72,
    color: palette.ink,
    ...display,
    fontSize: 17,
    lineHeight: 24,
    textAlign: 'center',
  },
});
