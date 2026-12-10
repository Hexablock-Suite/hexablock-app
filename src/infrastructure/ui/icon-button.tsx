import { Pressable, StyleSheet, View, type AccessibilityRole } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { lip, palette, space } from './theme';
import { useTap } from './use-tap';

// The icons of the app (#678), in the style of the icons of the team prototype: a rounded stroke
// 2.6 wide on a box of 24, in the color of the button that holds them. An icon is never alone:
// it sits in a button whose accessible name comes from the text catalog.
// Source: AI (Claude Code) drew these paths for this app. No path of the prototype carried over
// (docs/ai-usage-log.md, rows of 2026-12-05, #678 and #679).
const ICONS = {
  back: ['M15 5l-7 7 7 7', 'M8 12h12'],
  pause: ['M9 6v12', 'M15 6v12'],
  undo: ['M9 4L4 9l5 5', 'M4 9h10a5 5 0 0 1 0 10h-3'],
  redo: ['M15 4l5 5-5 5', 'M20 9H10a5 5 0 0 0 0 10h3'],
  rotate: ['M19 13a7 7 0 1 1-2.2-6.1', 'M19 4v5h-5'],
  sound: [
    'M3 9.5h4.5L12 6v12l-4.5-3.5H3z',
    'M15.5 9.8a3 3 0 0 1 0 4.4',
    'M18 7.5a6.5 6.5 0 0 1 0 9',
  ],
  mute: ['M3 9.5h4.5L12 6v12l-4.5-3.5H3z', 'M16 10l5 5', 'M21 10l-5 5'],
  trophy: [
    'M7.5 4h9v5a4.5 4.5 0 0 1-9 0z',
    'M7.5 6H5a2.5 2.5 0 0 0 2.6 4',
    'M16.5 6H19a2.5 2.5 0 0 1-2.6 4',
    'M12 13.5v4',
    'M8.5 20h7',
  ],
  user: ['M5 20.5a7 7 0 0 1 14 0'],
  help: ['M9.5 9a2.5 2.5 0 1 1 3.6 2.2c-.7.4-1.1 1-1.1 1.8v1'],
  podium: ['M3 20h18', 'M5 20v-6h4v6', 'M10 20V9h4v11', 'M15 20v-8h4v8'],
  // The close of a sign, the gear of the settings, the lock of a locked level and the star of the
  // star total of the map (#679).
  close: ['M6 6l12 12', 'M18 6L6 18'],
  gear: [
    'M12 5.5a6.5 6.5 0 1 1 0 13a6.5 6.5 0 1 1 0-13',
    'M12 8.8a3.2 3.2 0 1 1 0 6.4a3.2 3.2 0 1 1 0-6.4',
    'M12 3.5L12 6.5',
    'M18.01 5.99L15.89 8.11',
    'M20.5 12L17.5 12',
    'M18.01 18.01L15.89 15.89',
    'M12 20.5L12 17.5',
    'M5.99 18.01L8.11 15.89',
    'M3.5 12L6.5 12',
    'M5.99 5.99L8.11 8.11',
  ],
  lock: ['M8 11V8a4 4 0 0 1 8 0v3'],
  star: ['M12 3l2.6 5.9 6.4.7-4.8 4.3 1.4 6.3-5.6-3.3-5.6 3.3 1.4-6.3L3 9.6l6.4-.7z'],
} as const;

// The filled shapes of some icons, drawn under their strokes.
const FILLED: Partial<Record<IconName, string>> = {
  sound: 'M3 9.5h4.5L12 6v12l-4.5-3.5H3z',
  mute: 'M3 9.5h4.5L12 6v12l-4.5-3.5H3z',
  lock: 'M7.5 11h9a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2z',
  star: 'M12 3l2.6 5.9 6.4.7-4.8 4.3 1.4 6.3-5.6-3.3-5.6 3.3 1.4-6.3L3 9.6l6.4-.7z',
};

export type IconName = keyof typeof ICONS;

// One icon of `size` points in the color `color`. The part that holds it gives the name, so the
// screen reader skips the drawing (#679: the map and the level tiles also show an icon alone).
export function Icon({
  name,
  size = 24,
  color,
}: {
  readonly name: IconName;
  readonly size?: number;
  readonly color: string;
}) {
  const filled = FILLED[name];
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {filled === undefined ? null : <Path d={filled} fill={color} />}
      {ICONS[name].map((d) => (
        <Path
          key={d}
          d={d}
          stroke={color}
          strokeWidth={2.6}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
      {name === 'user' ? (
        <Circle cx={12} cy={8.5} r={3.6} stroke={color} strokeWidth={2.6} />
      ) : null}
      {name === 'help' ? <Circle cx={12} cy={18.5} r={1.4} fill={color} /> : null}
    </Svg>
  );
}

// The two looks of an icon button, as in the prototype: sun yellow for a control of the game,
// and the light panel for a control of a screen over the scene.
const LOOKS = {
  sun: { face: palette.sun, lip: palette.sunDeep, ink: palette.sunInk, rim: palette.sun },
  panel: { face: palette.panel, lip: palette.woodLight, ink: palette.woodDark, rim: palette.trim },
} as const;

// The sizes of an icon button: 56 points, 52 for the round pause button, and 44 for a small
// control, such as undo and redo in the bar of the game. Every one is a touch area of 44 or more.
const SIZES = { md: 56, sm: 44 } as const;

// A button with one icon, as the IconButton of the prototype (#678): a rounded square, or a circle
// with `round`, over its lip. A pressed button sinks onto its lip, and its bounds do not change.
// The screen reader reads `label`, a text of the catalog, as its name. A disabled button takes
// no press, fades and says that it is disabled. With `checked`, the button is a switch and says
// whether it is on, as the sound button does.
export function IconButton({
  icon,
  label,
  onPress,
  look = 'sun',
  size = 'md',
  round = false,
  disabled = false,
  checked,
}: {
  readonly icon: IconName;
  readonly label: string;
  readonly onPress: () => void;
  readonly look?: keyof typeof LOOKS;
  readonly size?: keyof typeof SIZES;
  readonly round?: boolean;
  readonly disabled?: boolean;
  readonly checked?: boolean;
}) {
  const tapped = useTap(onPress);
  const colors = LOOKS[look];
  const side = round && size === 'md' ? 52 : SIZES[size];
  const corner = round ? side / 2 : size === 'sm' ? 13 : 16;
  const role: AccessibilityRole = checked === undefined ? 'button' : 'switch';
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={checked === undefined ? { disabled } : { disabled, checked }}
      disabled={disabled}
      onPress={tapped}
      hitSlop={space.xs}
      style={[{ width: side, height: side + lip.md }, disabled && styles.disabled]}
    >
      {({ pressed }) => (
        <>
          <View
            style={[
              styles.lip,
              { top: lip.md, height: side, borderRadius: corner, backgroundColor: colors.lip },
            ]}
          />
          <View
            style={[
              styles.face,
              {
                width: side,
                height: side,
                borderRadius: corner,
                backgroundColor: colors.face,
                borderColor: colors.rim,
              },
              look === 'sun' && styles.sheen,
              pressed && styles.pressed,
            ]}
          >
            <Icon name={icon} size={size === 'sm' ? 22 : 24} color={colors.ink} />
          </View>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  lip: {
    position: 'absolute',
    left: 0,
    right: 0,
  },
  face: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
  },
  sheen: {
    boxShadow: `inset 0 3px 0 ${palette.sheen}`,
  },
  pressed: {
    transform: [{ translateY: lip.md }],
  },
  disabled: {
    opacity: 0.45,
  },
});
