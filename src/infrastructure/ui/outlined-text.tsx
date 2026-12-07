import { StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';

// A text with a wood outline, as the stroke of the effect texts of the team prototype (#294): the
// floating «+N» and the combo sticker. React Native draws no text stroke, so copies of the text in
// the outline color sit behind it, `width` points to each side. The copies take no press, and the
// screen reader reads the text once.
const DIRECTIONS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
] as const;

export function OutlinedText({
  text,
  style,
  outline,
  width,
}: {
  readonly text: string;
  // The style of the text: its color, face and size.
  readonly style: StyleProp<TextStyle>;
  readonly outline: string;
  readonly width: number;
}) {
  return (
    <View style={styles.box}>
      {DIRECTIONS.map(([x, y]) => (
        <Text
          key={`${x},${y}`}
          accessible={false}
          importantForAccessibility="no"
          style={[
            style,
            styles.copy,
            { color: outline, transform: [{ translateX: x * width }, { translateY: y * width }] },
          ]}
        >
          {text}
        </Text>
      ))}
      <Text style={style}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    position: 'absolute',
  },
});
