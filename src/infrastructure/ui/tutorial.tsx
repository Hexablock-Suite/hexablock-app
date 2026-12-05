import { useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';

import type { TutorialModel } from '../../adapters/home-presenter';
import { palette, serif, space } from './theme';
import { LipButton, WoodSign } from './wood';

// The how-to-play tutorial of one game (#187): a wood sign with the title, the name of the game
// and one step at a time, with the number of the step. «Next» shows the next step, and on the
// last step the main button says «done» and closes the tutorial. «Skip» closes it at any step.
// The step on screen is visual state only: the tutorial changes no game and opens on request,
// so the app keeps no «seen» state. Every text comes from the `TutorialModel` of the game.
// `TutorialOverlay` shows the sign over a veil, as the map opens it. The pause sign shows the
// sign inside its own modal (#295), so the system never holds two modals at once.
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
    <WoodSign style={styles.sign}>
      <View accessibilityViewIsModal style={styles.content}>
        <Text accessibilityRole="header" style={styles.title}>
          {tutorial.title}
        </Text>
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
        {last ? null : <LipButton label={tutorial.skip} look="panel" onPress={onClose} />}
      </View>
    </WoodSign>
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
  game: {
    color: palette.inkMuted,
    fontFamily: serif,
    fontSize: 14,
    letterSpacing: 0.6,
    textAlign: 'center',
    textTransform: 'uppercase',
  },
  count: {
    color: palette.woodDark,
    fontFamily: serif,
    fontSize: 14,
  },
  // The step keeps a minimum height, so the buttons stay in place from one step to the next.
  step: {
    alignSelf: 'stretch',
    minHeight: 72,
    color: palette.ink,
    fontFamily: serif,
    fontSize: 17,
    lineHeight: 24,
    textAlign: 'center',
  },
});
