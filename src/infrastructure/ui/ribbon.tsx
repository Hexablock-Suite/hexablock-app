import { StyleSheet, Text, View } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';

import { palette, space, display } from './theme';

// The height of the band and the width of each folded tail behind it.
const BAND = 38;
const TAIL = 26;

// The red ribbon of the prototype (#679, Ribbon): a band with its label on the left and its value
// on the right, and two folded tails behind it. The text is white at 20 points, the smallest size
// whose contrast on the red is enough. The screen reader reads the label and the value as one text.
// A ribbon with no value centers its label, as the «SUITE» ribbon of the logo.
export function Ribbon({ label, value }: { readonly label: string; readonly value?: string }) {
  return (
    <View
      style={styles.wrap}
      accessible
      accessibilityLabel={value === undefined ? label : `${label} ${value}`}
    >
      <Tail side="left" />
      <Tail side="right" />
      <View style={[styles.band, value === undefined && styles.centered]}>
        <Text style={styles.text}>{label}</Text>
        {value === undefined ? null : <Text style={styles.text}>{value}</Text>}
      </View>
    </View>
  );
}

// One folded tail, cut in a notch on its outer end.
function Tail({ side }: { readonly side: 'left' | 'right' }) {
  const points =
    side === 'left'
      ? `0,0 ${TAIL},0 ${TAIL},${BAND} 0,${BAND} ${TAIL * 0.34},${BAND / 2}`
      : `0,0 ${TAIL},0 ${TAIL * 0.66},${BAND / 2} ${TAIL},${BAND} 0,${BAND}`;
  return (
    <Svg
      width={TAIL}
      height={BAND}
      style={[styles.tail, side === 'left' ? styles.tailLeft : styles.tailRight]}
    >
      <Polygon points={points} fill={palette.ribbonDeep} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignSelf: 'center',
    marginHorizontal: TAIL,
    marginBottom: space.sm,
  },
  band: {
    minHeight: BAND,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.lg,
    paddingHorizontal: space.lg,
    backgroundColor: palette.ribbon,
    borderRadius: 4,
  },
  centered: {
    justifyContent: 'center',
  },
  tail: {
    position: 'absolute',
    top: space.sm,
  },
  tailLeft: {
    left: -18,
  },
  tailRight: {
    right: -18,
  },
  text: {
    color: palette.white,
    ...display,
    fontSize: 20,
  },
});
