import { useEffect, useId, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path, Polygon, Text as SvgText, TextPath } from 'react-native-svg';

import { IconButton } from './icon-button';
import { easeBounce, easeLoop, useMotion } from './motion';
import { duration, lip, palette, radius, shadow, space, FONT_FAMILY } from './theme';

// The wood sign of the prototype (#679, Signboard): the one frame of the result, the zone, the
// level selector, the settings and the pause. A wood frame with a lip, a crest of half a hexagon
// on top with the arched title, a cream panel with its content, and on the result and the level
// selector two posts with red pennants. It enters by falling from above with the bounce of the
// tokens, or by rising from below for the zone sign. With reduced motion on, it shows at once.

// The room above the frame for the crest and the title.
const CREST_ROOM = 48;
const CREST_HEIGHT = 64;
// The bend of the arched title: how far its middle rises above its ends.
const BEND = 22;

export interface SignboardProps {
  // The title of the sign, at most 12 characters so that the arch does not squeeze it.
  readonly title: string;
  readonly children: ReactNode;
  // The width of the arched title, and the size of its letters.
  readonly titleWidth?: number;
  readonly titleSize?: number;
  // Two posts with pennants behind the sign: only on the result and the level selector.
  readonly posts?: boolean;
  // How the sign enters: it falls from above, or it rises from below.
  readonly enter?: 'drop' | 'rise';
  // The close button at the top right of the sign, with its label from the text catalog.
  readonly close?: { readonly label: string; readonly onPress: () => void };
  readonly style?: StyleProp<ViewStyle>;
}

export function Signboard({
  title,
  children,
  titleWidth = 240,
  titleSize,
  posts = false,
  enter = 'drop',
  close,
  style,
}: SignboardProps) {
  // A long title gets smaller letters, so it stays inside the crest.
  const size = Math.min(titleSize ?? 34, title.length > 11 ? 26 : 34);
  const motion = useMotion();
  const shown = useSharedValue(motion ? 0 : 1);
  useEffect(() => {
    if (motion) shown.value = withTiming(1, { duration: duration.sign, easing: easeBounce });
  }, [motion, shown]);
  const from = enter === 'drop' ? -420 : 420;
  const entering = useAnimatedStyle(() => ({
    opacity: Math.min(1, shown.value / 0.6),
    transform: [
      { translateY: (1 - shown.value) * from },
      { rotate: `${enter === 'drop' ? (1 - shown.value) * -4 : 0}deg` },
    ],
  }));
  return (
    <Animated.View style={[styles.sign, style, entering]}>
      {posts ? (
        <>
          <Post side="left" />
          <Post side="right" />
        </>
      ) : null}
      <View style={styles.frame}>
        <Crest />
        <View style={styles.body}>{children}</View>
      </View>
      <View style={styles.title} pointerEvents="none">
        <ArchedTitle text={title} width={titleWidth} size={size} />
      </View>
      {close === undefined ? null : (
        <View style={styles.close}>
          <IconButton
            icon="close"
            label={close.label}
            look="panel"
            size="sm"
            onPress={close.onPress}
          />
        </View>
      )}
    </Animated.View>
  );
}

// The crest of half a hexagon: the wood, the lilac trim and the cream face inside it.
function Crest() {
  const layers: readonly (readonly [string, number, readonly [number, number, number, number]])[] =
    [
      [palette.wood, 0, [9, 20, 80, 91]],
      [palette.trim, 8, [11, 21.5, 78.5, 89]],
      [palette.panel, 14, [13, 23, 77, 87]],
    ];
  return (
    <View style={styles.crest} pointerEvents="none">
      <Svg
        width="100%"
        height={CREST_HEIGHT}
        viewBox={`0 0 100 ${CREST_HEIGHT}`}
        preserveAspectRatio="none"
      >
        {layers.map(([fill, top, [a, b, c, d]]) => (
          <Polygon
            key={fill}
            points={`${a},${CREST_HEIGHT} ${b},${top} ${c},${top} ${d},${CREST_HEIGHT}`}
            fill={fill}
          />
        ))}
      </Svg>
    </View>
  );
}

// The title of the sign along an arch. The screen reader reads it as the header of the sign.
export function ArchedTitle({
  text,
  width,
  size,
}: {
  readonly text: string;
  readonly width: number;
  readonly size: number;
}) {
  const id = `arch${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const height = size + BEND + 8;
  const base = height - 6;
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={text}>
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        <Path
          id={id}
          d={`M 10 ${base} Q ${width / 2} ${base - BEND * 2} ${width - 10} ${base}`}
          fill="none"
        />
        <SvgText fill={palette.ink} fontFamily={FONT_FAMILY} fontSize={size} textAnchor="middle">
          <TextPath href={`#${id}`} startOffset="50%">
            {text}
          </TextPath>
        </SvgText>
      </Svg>
    </View>
  );
}

// One post of the sign with its pole and its red pennant, which waves slowly.
function Post({ side }: { readonly side: 'left' | 'right' }) {
  const motion = useMotion();
  const wave = useSharedValue(1);
  useEffect(() => {
    if (motion) {
      wave.value = withRepeat(withTiming(0.75, { duration: 1200, easing: easeLoop }), -1, true);
    }
  }, [motion, wave]);
  const waving = useAnimatedStyle(() => ({ transform: [{ scaleX: wave.value }] }));
  const left = side === 'left';
  return (
    <View
      pointerEvents="none"
      style={[styles.post, left ? styles.postLeft : styles.postRight]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={styles.pole} />
      <Animated.View
        style={[
          styles.pennant,
          left ? styles.pennantLeft : styles.pennantRight,
          { transformOrigin: left ? 'left' : 'right' },
          waving,
        ]}
      >
        <Svg width={30} height={18}>
          <Polygon points={left ? '0,0 30,9 0,18' : '30,0 0,9 30,18'} fill={palette.ribbon} />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  sign: {
    marginTop: CREST_ROOM,
  },
  frame: {
    backgroundColor: palette.wood,
    borderRadius: radius.lg,
    padding: 10,
    boxShadow: `inset 0 4px 0 ${palette.woodLight}, 0 ${lip.lg}px 0 ${palette.woodDark}, ${shadow.sign}`,
  },
  crest: {
    position: 'absolute',
    top: -46,
    left: '7%',
    right: '7%',
    height: CREST_HEIGHT,
  },
  body: {
    alignItems: 'center',
    backgroundColor: palette.panel,
    borderColor: palette.trim,
    borderRadius: radius.md,
    borderWidth: 6,
    paddingTop: 40,
    paddingHorizontal: space.lg,
    paddingBottom: space.xl,
  },
  title: {
    position: 'absolute',
    top: -40,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  close: {
    position: 'absolute',
    top: -34,
    right: 10,
  },
  post: {
    position: 'absolute',
    top: -24,
    width: 14,
    height: 34,
    backgroundColor: palette.wood,
    borderRadius: 3,
    boxShadow: `inset 0 3px 0 ${palette.woodLight}`,
  },
  postLeft: {
    left: 18,
  },
  postRight: {
    right: 18,
  },
  pole: {
    position: 'absolute',
    left: 5,
    top: -34,
    width: 4,
    height: 36,
    backgroundColor: palette.sunDeep,
    borderRadius: 2,
  },
  pennant: {
    position: 'absolute',
    top: -34,
  },
  pennantLeft: {
    left: 9,
  },
  pennantRight: {
    right: 9,
  },
});
