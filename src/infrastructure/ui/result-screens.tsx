import type { ReactNode } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { ResultViewModel } from '../../adapters/result-presenter';
import { numberText } from '../../adapters/number-text';
import { Confetti } from './confetti';
import { useCountUp } from './count-up';
import { Hexi } from './hexi';
import { Ribbon } from './ribbon';
import { Signboard } from './signboard';
import { StarRow } from './stars';
import { display, lineFor, palette, space } from './theme';
import { LipButton } from './wood';

// The size of Hexi beside the buttons of the result sign. It leaves room for a button label of
// 15 letters on one line at the width of a small phone.
const HEXI = 72;

// The measures of the result sign (#679), from the result sign of the prototype at the size of a
// phone: its title of 28 points (the size of a long title), its stars a fifth smaller than 44, 52
// and 44, its score of 56 points (its size on a short screen) and its small buttons, 44 points
// high with 16-point capitals, at least 170 wide. So the sign takes less than half of a phone of
// 393 × 852, and Hexi stays beside the buttons.
const TITLE = 28;
const STARS = [36, 44, 36] as const;
const SCORE = 56;

// The victory screen (issue #180, APP-FR-07), the MVP view of `ResultPresenter` for a won game.
// It opens over the game screen when the presenter shows a victory. It offers the next level of a
// won level (Fit, Sort) or a new game of a game with no levels (Lines, Merge), when the view model
// has one, and the way back to the map. Every visible text comes from the view model, which reads
// the text catalog (APP-FR-11). The back gesture of the system goes back to the map.
// When the backend refused the token of the sync after the save (#46), both screens show the
// request to sign in and a button that calls `onSignIn`.
// Since #679 both screens are the result sign of the team prototype (`ResultSign`).
export function VictoryScreen({
  model,
  onNext,
  onNewGame,
  onBack,
  onSignIn,
}: {
  readonly model: ResultViewModel;
  // Opens the level whose text is `levelId`.
  readonly onNext: (levelId: string) => void;
  readonly onNewGame: () => void;
  readonly onBack: () => void;
  // Opens the account screen.
  readonly onSignIn: () => void;
}) {
  const { next, newGame } = model;
  const main =
    next !== undefined
      ? { label: next.label, onPress: () => onNext(next.levelId) }
      : newGame !== undefined
        ? { label: newGame, onPress: onNewGame }
        : undefined;
  return <ResultSign model={model} main={main} onBack={onBack} onSignIn={onSignIn} />;
}

// The defeat screen (issue #180, APP-FR-07), the MVP view of `ResultPresenter` for a lost game.
// It opens over the game screen when the presenter shows a defeat, and it offers a retry and the
// way back to the map.
export function DefeatScreen({
  model,
  onRetry,
  onBack,
  onSignIn,
}: {
  readonly model: ResultViewModel;
  readonly onRetry: () => void;
  readonly onBack: () => void;
  // Opens the account screen.
  readonly onSignIn: () => void;
}) {
  const main = model.retry === undefined ? undefined : { label: model.retry, onPress: onRetry };
  return <ResultSign model={model} main={main} onBack={onBack} onSignIn={onSignIn} />;
}

// The result sign of the prototype (#679, Signboard): a wood sign on posts with pennants over a
// veil. Its arched title says the result. A won level shows its stars, which pop one after the
// other; any other end shows the final score, which counts up from 0. The ribbon «Tu mejor N» of a
// game with no levels follows. Below the sign, Hexi celebrates a victory or is sad after a
// defeat, beside the buttons: the one yellow action of the screen, `main`, and the way back to
// the map below it. With no main action, the way back is the yellow action. The text of a failed
// save and the request to sign in show in the sign. With reduced motion on, every value shows at
// once. Since #294 a new record of a game with no levels shows the ribbon «¡Nuevo récord!» in place
// of «Tu mejor N», and a victory or a new record lets confetti fall over the screen, as in the
// prototype (`Confetti`, which draws nothing with reduced motion on).
function ResultSign({
  model,
  main,
  onBack,
  onSignIn,
}: {
  readonly model: ResultViewModel;
  readonly main?: { readonly label: string; readonly onPress: () => void };
  readonly onBack: () => void;
  readonly onSignIn: () => void;
}) {
  const { signIn } = model;
  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={onBack}>
      <ScrollView style={styles.scrim} contentContainerStyle={styles.center}>
        <View accessibilityViewIsModal style={styles.column}>
          <Signboard title={model.title} titleSize={TITLE} posts style={styles.sign}>
            {model.stars === undefined ? (
              <FinalScore label={model.scoreLabel} score={model.score} />
            ) : (
              <View
                accessible
                accessibilityLabel={`${model.starsLabel ?? ''} ${model.stars}`.trim()}
                style={styles.stars}
              >
                <StarRow count={model.stars} sizes={STARS} pop />
              </View>
            )}
            {model.best === undefined ? null : (
              <Ribbon label={model.best.label} value={model.best.value} />
            )}
            {model.error === undefined ? null : (
              <Text accessibilityRole="alert" style={styles.error}>
                {model.error}
              </Text>
            )}
            {signIn === undefined ? null : (
              <View style={styles.signIn}>
                <Text accessibilityRole="alert" style={styles.error}>
                  {signIn.text}
                </Text>
                <LipButton label={signIn.label} look="panel" small onPress={onSignIn} />
              </View>
            )}
          </Signboard>
          <View style={styles.foot}>
            <Hexi mood={model.victory ? 'celebrate' : 'sad'} size={HEXI} />
            <Buttons>
              {main === undefined ? null : (
                <LipButton label={main.label} look="sun" small fill onPress={main.onPress} />
              )}
              <LipButton
                label={model.back}
                look={main === undefined ? 'sun' : 'panel'}
                small
                fill
                onPress={onBack}
              />
            </Buttons>
          </View>
        </View>
      </ScrollView>
      {model.celebrate === true ? <Confetti /> : null}
    </Modal>
  );
}

// The final score as it counts up, with its label for the screen reader.
function FinalScore({ label, score }: { readonly label: string; readonly score: number }) {
  const shown = useCountUp(score);
  return (
    <View accessible accessibilityLabel={`${label} ${score}`} style={styles.score}>
      <Text style={styles.scoreLabel}>{label}</Text>
      <Text style={styles.scoreValue}>{numberText(shown)}</Text>
    </View>
  );
}

function Buttons({ children }: { readonly children: ReactNode }) {
  return <View style={styles.buttons}>{children}</View>;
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
  column: {
    width: '100%',
    maxWidth: 320,
    alignSelf: 'center',
  },
  sign: {
    width: '100%',
  },
  stars: {
    marginTop: space.xs,
    marginBottom: space.md,
  },
  score: {
    alignItems: 'center',
    marginBottom: space.sm,
  },
  scoreLabel: {
    color: palette.inkMuted,
    ...display,
    fontSize: 14,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  scoreValue: {
    color: palette.ink,
    ...display,
    fontSize: SCORE,
    lineHeight: lineFor(SCORE),
    fontVariant: ['lining-nums', 'tabular-nums'],
  },
  signIn: {
    alignItems: 'center',
    gap: space.sm,
    marginTop: space.sm,
  },
  error: {
    color: palette.ribbonDeep,
    ...display,
    fontSize: 16,
    marginTop: space.sm,
    textAlign: 'center',
  },
  foot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    marginTop: space.xl,
  },
  buttons: {
    flexShrink: 1,
    minWidth: 170,
    gap: space.xs,
  },
});
