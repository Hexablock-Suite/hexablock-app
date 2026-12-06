import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { lip, palette, radius, display, shadow, space } from './theme';

// A wood sign of the prototype: a wood frame with a lip and a light panel inside.
// The panel carries the text, so the text keeps its contrast on any part of the scene.
export function WoodSign({
  children,
  style,
}: {
  readonly children: ReactNode;
  readonly style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.frame, style]}>
      <View style={styles.panel}>{children}</View>
    </View>
  );
}

// The tray of the pieces at the foot of the game screen, as the PieceTray of the team prototype
// (#678): a wood frame with a light top edge and a lip, and a light panel inside with a lilac rim.
export function WoodTray({
  children,
  style,
}: {
  readonly children: ReactNode;
  readonly style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.tray, style]}>
      <View style={styles.trayPanel}>{children}</View>
    </View>
  );
}

// A number with a thin space between each group of three digits, as the prototype writes it:
// «8 192». It changes the look of the number only.
export function digitsOf(value: number): string {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, '\u2009');
}

// The score sign of the game screen, as the HUD of the team prototype (#678): a small wood sign
// with the label of the score, the score in large tabular figures, and one small line for each
// of `lines`, such as the best score or the time. The screen reader reads the sign as one header
// with `label` as its name, so it hears the game, the score and its state in one go.
export function ScoreSign({
  label,
  scoreLabel,
  score,
  lines,
}: {
  readonly label: string;
  readonly scoreLabel: string;
  readonly score: number;
  readonly lines: readonly string[];
}) {
  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel={label}
      accessibilityLiveRegion="polite"
      style={styles.scoreSign}
    >
      <Text style={styles.scoreSmall}>{scoreLabel}</Text>
      <Text style={styles.scoreValue} numberOfLines={1} adjustsFontSizeToFit>
        {digitsOf(score)}
      </Text>
      {lines.map((line) => (
        <Text key={line} style={styles.scoreSmall} numberOfLines={1}>
          {line}
        </Text>
      ))}
    </View>
  );
}

// The two looks of a button: the sun-yellow main action and the light panel of a side action.
const LOOKS = {
  sun: { face: palette.sun, lip: palette.sunDeep, ink: palette.sunInk, border: palette.sun },
  panel: {
    face: palette.panel,
    lip: palette.woodLight,
    ink: palette.woodDark,
    border: palette.trim,
  },
} as const;

// A button with a face over a lip, as in the prototype. A pressed button sinks onto its lip,
// and its bounds do not change. The screen reader reads the label as the name of the button.
// A disabled button takes no press, fades, and tells the screen reader that it is disabled (#175).
export function LipButton({
  label,
  look,
  onPress,
  disabled = false,
}: {
  readonly label: string;
  readonly look: keyof typeof LOOKS;
  readonly onPress: () => void;
  readonly disabled?: boolean;
}) {
  const colors = LOOKS[look];
  const main = look === 'sun';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={space.sm}
      style={[styles.button, disabled && styles.disabled]}
    >
      {({ pressed }) => (
        <>
          <View style={[styles.lip, { backgroundColor: colors.lip }]} />
          <View
            style={[
              styles.face,
              main ? styles.mainFace : styles.sideFace,
              { backgroundColor: colors.face, borderColor: colors.border },
              pressed && styles.pressed,
            ]}
          >
            <Text
              style={[
                styles.label,
                main ? styles.mainLabel : styles.sideLabel,
                { color: colors.ink },
              ]}
            >
              {label}
            </Text>
          </View>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  frame: {
    backgroundColor: palette.wood,
    borderRadius: radius.md,
    padding: 5,
    boxShadow: `0 ${lip.md}px 0 ${palette.woodDark}, ${shadow.soft}`,
  },
  panel: {
    alignItems: 'center',
    backgroundColor: palette.panel,
    borderColor: palette.trim,
    borderRadius: radius.sm,
    borderWidth: 3,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  tray: {
    alignSelf: 'stretch',
    backgroundColor: palette.wood,
    borderRadius: radius.lg,
    padding: 7,
    boxShadow: `inset 0 3px 0 ${palette.woodLight}, 0 ${lip.md}px 0 ${palette.woodDark}`,
  },
  trayPanel: {
    alignItems: 'center',
    backgroundColor: palette.panel,
    borderColor: palette.trim,
    borderRadius: radius.md,
    borderWidth: 5,
    padding: space.sm,
  },
  scoreSign: {
    alignItems: 'center',
    flexShrink: 1,
    minWidth: 128,
    maxWidth: '60%',
    backgroundColor: palette.panel,
    borderColor: palette.wood,
    borderRadius: radius.md,
    borderWidth: 4,
    paddingHorizontal: 14,
    paddingTop: 6,
    paddingBottom: 7,
    boxShadow: `inset 0 0 0 3px ${palette.trim}, 0 5px 0 ${palette.woodDark}, ${shadow.soft}`,
  },
  scoreSmall: {
    ...display,
    color: palette.inkMuted,
    fontSize: 13,
    letterSpacing: 0.5,
    lineHeight: 16,
  },
  scoreValue: {
    ...display,
    color: palette.ink,
    fontSize: 30,
    fontVariant: ['lining-nums', 'tabular-nums'],
    lineHeight: 32,
  },
  button: {
    alignSelf: 'center',
    paddingBottom: lip.md,
  },
  lip: {
    position: 'absolute',
    top: lip.md,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: radius.pill,
  },
  face: {
    alignItems: 'center',
    borderRadius: radius.pill,
    borderWidth: 3,
    justifyContent: 'center',
  },
  mainFace: {
    minHeight: 56,
    minWidth: 200,
    paddingHorizontal: space.xxl,
    boxShadow: `inset 0 3px 0 rgba(255, 255, 255, 0.35)`,
  },
  sideFace: {
    minHeight: 48,
    paddingHorizontal: space.xl,
  },
  pressed: {
    transform: [{ translateY: lip.md }],
  },
  disabled: {
    opacity: 0.45,
  },
  label: {
    ...display,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  mainLabel: {
    fontSize: 22,
  },
  sideLabel: {
    fontSize: 17,
  },
});
