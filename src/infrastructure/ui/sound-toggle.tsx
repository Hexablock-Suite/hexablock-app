import { Pressable, StyleSheet, Text } from 'react-native';

import type { SoundControlModel } from '../../adapters/home-presenter';
import { palette, radius, serif, space } from './theme';
import { WoodSign } from './wood';

// The sound control of the settings (APP-FR-10, issue #50): one switch that mutes the effects and
// the music, on a wood sign with its label. The screen reader reads it as a switch, which is on
// when the sound is not muted. A tap asks for the other state. The home screen shows it, and the
// pause sign of #295 can show the same control.
export function SoundToggle({
  control,
  onChoose,
}: {
  readonly control: SoundControlModel;
  readonly onChoose: (muted: boolean) => void;
}) {
  const { label, state, muted } = control;
  return (
    <WoodSign style={styles.sign}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        accessibilityRole="switch"
        accessibilityLabel={label}
        aria-checked={!muted}
        onPress={() => onChoose(!muted)}
        style={({ pressed }) => [styles.choice, !muted && styles.on, pressed && styles.pressed]}
      >
        <Text style={[styles.state, !muted && styles.onState]} numberOfLines={1}>
          {state}
        </Text>
      </Pressable>
    </WoodSign>
  );
}

const styles = StyleSheet.create({
  // The same width as the signs of the other settings.
  sign: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 360,
  },
  label: {
    color: palette.inkMuted,
    fontFamily: serif,
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  choice: {
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    marginTop: space.xs,
    backgroundColor: palette.white,
    borderColor: palette.trim,
    borderRadius: radius.md,
    borderWidth: 2,
    paddingHorizontal: space.xs,
  },
  on: {
    backgroundColor: palette.sun,
    borderColor: palette.sun,
  },
  pressed: {
    opacity: 0.8,
  },
  state: {
    color: palette.woodDark,
    fontFamily: serif,
    fontSize: 15,
  },
  onState: {
    color: palette.sunInk,
  },
});
