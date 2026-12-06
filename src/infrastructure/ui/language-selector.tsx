import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { LanguageChoice } from '../../adapters/home-presenter';
import { palette, radius, display, space } from './theme';
import { useTap } from './use-tap';

// The language control of the settings sign (APP-FR-11, issues #163 and #679): one choice for each
// language of the app, with its label, as a section of the sign that holds it. The choices make a
// radio group, so the screen reader reads each language and whether it is chosen. A tap on a
// language chooses it.
export function LanguageSelector({
  label,
  languages,
  onChoose,
}: {
  readonly label: string;
  readonly languages: readonly LanguageChoice[];
  readonly onChoose: (id: string) => void;
}) {
  const choose = useTap(onChoose);
  return (
    <View style={styles.sign}>
      <Text style={styles.label}>{label}</Text>
      <View accessibilityRole="radiogroup" style={styles.choices}>
        {languages.map((language) => (
          <Pressable
            key={language.id}
            accessibilityRole="radio"
            accessibilityState={{ checked: language.chosen }}
            onPress={() => choose(language.id)}
            style={({ pressed }) => [
              styles.choice,
              language.chosen && styles.chosen,
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.name, language.chosen && styles.chosenName]} numberOfLines={1}>
              {language.name}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // A section of the sign that holds it (the settings and the pause, #679): it takes the width of
  // that sign, with no frame of its own, so its choices keep room for their names.
  sign: {
    alignSelf: 'stretch',
    alignItems: 'center',
  },
  label: {
    color: palette.inkMuted,
    ...display,
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  choices: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    gap: space.sm,
    marginTop: space.xs,
  },
  choice: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    backgroundColor: palette.white,
    borderColor: palette.trim,
    borderRadius: radius.md,
    borderWidth: 2,
    paddingHorizontal: space.xs,
  },
  chosen: {
    backgroundColor: palette.sun,
    borderColor: palette.sun,
  },
  pressed: {
    opacity: 0.8,
  },
  name: {
    color: palette.woodDark,
    ...display,
    fontSize: 15,
  },
  chosenName: {
    color: palette.sunInk,
  },
});
