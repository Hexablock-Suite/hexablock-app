import { StyleSheet, View } from 'react-native';
import Svg, { Text as SvgText } from 'react-native-svg';

import { Ribbon } from './ribbon';
import { palette, FONT_FAMILY } from './theme';

// The sticker logo of the home screen (#679, Logo of the prototype): the brand in sun-yellow
// Young Serif with a thick wood outline and a solid wood shadow, and the red ribbon «SUITE»
// below it. The screen reader reads the name of the suite as the header of the screen.
export function Logo({
  title,
  brand,
  suite,
  width,
}: {
  readonly title: string;
  readonly brand: string;
  readonly suite: string;
  readonly width: number;
}) {
  const size = width / 5.4;
  const high = size * 1.35;
  const base = size * 1.05;
  const text = (props: Record<string, unknown>) => (
    <SvgText
      x={width / 2}
      y={base}
      fontFamily={FONT_FAMILY}
      fontSize={size}
      textAnchor="middle"
      strokeLinejoin="round"
      {...props}
    >
      {brand}
    </SvgText>
  );
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={title} style={styles.logo}>
      <Svg width={width} height={high}>
        {text({
          fill: palette.woodDark,
          stroke: palette.woodDark,
          strokeWidth: size * 0.16,
          dy: size * 0.08,
        })}
        {text({ fill: palette.woodDark, stroke: palette.woodDark, strokeWidth: size * 0.16 })}
        {text({ fill: palette.sun })}
      </Svg>
      <View style={styles.ribbon}>
        <Ribbon label={suite} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  logo: {
    alignItems: 'center',
  },
  ribbon: {
    marginTop: -6,
    transform: [{ rotate: '-3deg' }],
  },
});
