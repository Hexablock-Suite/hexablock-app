import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Ellipse, Path, Polygon, Rect } from 'react-native-svg';

import { easeLoop, easeOut, useMotion } from './motion';
import { palette } from './theme';

// Hexi, the mascot of the team prototype (#679, Mascot), drawn again for the app: a flat hexagon
// body with a light upper part, oval eyes with a glint, wood arms and legs and a contact shade.
// It breathes every 2.4 s and blinks every 3.6 s; on a celebration it hops. With reduced motion
// on, it stands still. It is decoration: the screen reader skips it, and no text names its mood.

// The moods of the prototype: happy on the menus and after a clear, celebrating a combo or a
// victory, sad after a defeat, surprised by a big placement, nervous when little space is left.
export type HexiMood = 'happy' | 'celebrate' | 'sad' | 'surprised' | 'nervous';

// The box of the drawing, the center and the radius of the body, and the timing of the motion.
const WIDE = 100;
const HIGH = 125;
const CX = 50;
const CY = 52;
const BODY = 37;
const BREATH_MS = 2400;
const BLINK_MS = 3600;
const HOP_MS = 700;

// The six corners of a hexagon with a point on top, `radius` from the center of the body.
function bodyPoints(radius: number, dy = 0): string {
  return Array.from({ length: 6 }, (_, at) => {
    const angle = -Math.PI / 2 + (at * Math.PI) / 3;
    return `${CX + radius * Math.cos(angle)},${CY + radius * Math.sin(angle) + dy}`;
  }).join(' ');
}

// One arm from the side of the body, `side` -1 on the left and 1 on the right, to its hand.
function arm(side: -1 | 1, hand: { readonly x: number; readonly y: number }): string {
  const shoulderY = hand.y < CY ? CY - 4 : CY + 3;
  return `M${CX + side * 33} ${shoulderY} L${CX + side * hand.x} ${hand.y}`;
}

// The hand of each mood, as the distance from the center and the height: up to celebrate, down
// when sad, and out to the side otherwise.
const HANDS: Readonly<Record<HexiMood, { readonly x: number; readonly y: number }>> = {
  celebrate: { x: 46, y: 21 },
  sad: { x: 40, y: 77 },
  happy: { x: 44, y: 67 },
  surprised: { x: 44, y: 67 },
  nervous: { x: 44, y: 67 },
};

export function Hexi({
  mood = 'happy',
  size = 120,
  color = palette.sun,
}: {
  readonly mood?: HexiMood;
  readonly size?: number;
  readonly color?: string;
}) {
  const motion = useMotion();
  const breath = useSharedValue(0);
  const blink = useSharedValue(1);
  const hop = useSharedValue(0);
  const celebrating = mood === 'celebrate';
  useEffect(() => {
    if (!motion) return undefined;
    breath.value = withRepeat(
      withTiming(1, { duration: BREATH_MS / 2, easing: easeLoop }),
      -1,
      true,
    );
    blink.value = withRepeat(
      withSequence(
        withTiming(1, { duration: BLINK_MS * 0.92 }),
        withTiming(0.1, { duration: BLINK_MS * 0.03 }),
        withTiming(1, { duration: BLINK_MS * 0.05 }),
      ),
      -1,
    );
    return () => {
      cancelAnimation(breath);
      cancelAnimation(blink);
    };
  }, [motion, breath, blink]);
  useEffect(() => {
    if (!motion || !celebrating) {
      cancelAnimation(hop);
      hop.value = 0;
      return undefined;
    }
    hop.value = withRepeat(
      withSequence(
        withTiming(1, { duration: HOP_MS * 0.4, easing: easeOut }),
        withTiming(0, { duration: HOP_MS * 0.6, easing: easeOut }),
      ),
      -1,
    );
    return () => cancelAnimation(hop);
  }, [motion, celebrating, hop]);
  const bodyStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: -10 * hop.value * (size / WIDE) },
      { scaleX: 1 + 0.03 * breath.value - 0.02 * hop.value },
      { scaleY: 1 - 0.03 * breath.value + 0.04 * hop.value },
    ],
  }));
  const eyeStyle = useAnimatedStyle(() => ({ transform: [{ scaleY: blink.value }] }));
  const height = (size * HIGH) / WIDE;
  const box = { width: size, height };
  const eyeY = mood === 'sad' ? 48 : 45;
  const look = mood === 'nervous' ? 3 : 0;
  const feetY = 106;
  return (
    <View
      style={box}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg style={StyleSheet.absoluteFill} viewBox={`0 0 ${WIDE} ${HIGH}`}>
        {[-1, 1].map((side) => (
          <Rect
            key={`leg${side}`}
            x={CX + side * 9.5 - 4}
            y={85}
            width={8}
            height={feetY - 82}
            rx={4}
            fill={palette.woodDark}
          />
        ))}
        <Ellipse cx={CX} cy={116} rx={28} ry={4} fill={palette.shade} />
        {[-1, 1].map((side) => (
          <Rect
            key={`foot${side}`}
            x={CX + side * 12 - 7}
            y={feetY}
            width={14}
            height={7}
            rx={3.5}
            fill={palette.ink}
          />
        ))}
      </Svg>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          { transformOrigin: `50% ${(92 / HIGH) * 100}%` },
          bodyStyle,
        ]}
      >
        <Svg style={StyleSheet.absoluteFill} viewBox={`0 0 ${WIDE} ${HIGH}`}>
          {([-1, 1] as const).map((side) => (
            <Path
              key={side}
              d={arm(side, HANDS[mood])}
              stroke={palette.woodDark}
              strokeWidth={6}
              strokeLinecap="round"
              fill="none"
            />
          ))}
          <Polygon points={bodyPoints(BODY, 3)} fill={palette.shade} />
          <Polygon points={bodyPoints(BODY)} fill={color} />
          <Polygon points={bodyPoints(BODY * 0.66, -BODY * 0.3)} fill={palette.sheen} />
          <Mouth mood={mood} />
        </Svg>
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { transformOrigin: `50% ${(eyeY / HIGH) * 100}%` },
            eyeStyle,
          ]}
        >
          <Svg style={StyleSheet.absoluteFill} viewBox={`0 0 ${WIDE} ${HIGH}`}>
            {[-1, 1].map((side) => (
              <Ellipse
                key={`eye${side}`}
                cx={CX + side * 10 + look}
                cy={eyeY}
                rx={5}
                ry={7}
                fill={palette.ink}
              />
            ))}
            {[-1, 1].map((side) => (
              <Circle
                key={`glint${side}`}
                cx={CX + side * 10 + look + 1.6}
                cy={eyeY - 2.5}
                r={1.8}
                fill={palette.white}
              />
            ))}
          </Svg>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

// The mouth of each mood, with the tear of the sad mood and the sweat of the nervous one.
// Each curve is built from the center of the body, so the drawing has no copied path.
function Mouth({ mood }: { readonly mood: HexiMood }) {
  const line = { stroke: palette.ink, strokeLinecap: 'round', fill: 'none' } as const;
  const drop = (x: number, y: number, tall: number) =>
    `M${x} ${y} Q${x - tall * 0.45} ${y + tall * 0.7} ${x} ${y + tall} Q${x + tall * 0.45} ${y + tall * 0.7} ${x} ${y} Z`;
  switch (mood) {
    case 'celebrate':
      return (
        <>
          <Path d={`M${CX - 12} 58 Q${CX} 78 ${CX + 12} 58 Z`} fill={palette.ink} />
          <Path d={`M${CX - 6} 66 Q${CX} 72 ${CX + 6} 66 Z`} fill={palette.ribbon} />
        </>
      );
    case 'sad':
      return (
        <>
          <Path d={`M${CX - 8} 67 Q${CX} 59 ${CX + 8} 67`} strokeWidth={3.4} {...line} />
          <Path d={drop(CX + 12, 53, 8)} fill={palette.sky} />
        </>
      );
    case 'surprised':
      return <Ellipse cx={CX} cy={63} rx={5} ry={6.5} fill={palette.ink} />;
    case 'nervous': {
      const zigzag = Array.from(
        { length: 6 },
        (_, at) => `${CX - 11 + at * 4.4},${at % 2 === 0 ? 63 : 60}`,
      );
      return (
        <>
          <Path d={`M${zigzag.join(' L')}`} strokeWidth={2.8} strokeLinejoin="round" {...line} />
          <Path d={drop(CX + 27, 27, 11)} fill={palette.sky} />
        </>
      );
    }
    default:
      return <Path d={`M${CX - 9} 60 Q${CX} 68 ${CX + 9} 60`} strokeWidth={3.4} {...line} />;
  }
}
