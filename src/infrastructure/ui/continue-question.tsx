import { Modal, StyleSheet, Text, View } from 'react-native';

import type { GameViewModel } from '../../adapters/game-presenter';
import { HexStone } from './hex-stone';
import { palette, serif, space } from './theme';
import { LipButton, WoodSign } from './wood';

// The question about a saved game (#530): a wood sign over a veil with the question, the button
// that continues the saved game, the button that starts a new game and the way back to the map.
// After a failed read of the saved game, the view model gives the texts of that case, and the
// first button tries again (#620).
// The way back and the back gesture of the system leave the question, and nothing changes.
// Every text comes from the view model and from the label of the map button of the screen.
export function ContinueQuestion({
  question,
  back,
  onContinue,
  onNewGame,
  onLeave,
}: {
  readonly question: NonNullable<GameViewModel<unknown, unknown, unknown>['question']>;
  readonly back: string;
  readonly onContinue: () => void;
  readonly onNewGame: () => void;
  readonly onLeave: () => void;
}) {
  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={onLeave}>
      <View style={styles.scrim}>
        <WoodSign style={styles.sign}>
          <View accessibilityViewIsModal style={styles.content}>
            <HexStone size={56} colors={{ tone: palette.sun, wash: palette.white }} />
            <Text accessibilityRole="header" style={styles.title}>
              {question.title}
            </Text>
            <LipButton label={question.continue} look="sun" onPress={onContinue} />
            <LipButton label={question.newGame} look="panel" onPress={onNewGame} />
            <LipButton label={back} look="panel" onPress={onLeave} />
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
