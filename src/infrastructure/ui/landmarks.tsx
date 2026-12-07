import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Ellipse, G, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';

import { useLoop } from './loop';
import { palette, worldTone, type LandmarkKind, FONT_FAMILY, pieceColors } from './theme';

// The animated landmark of each world of the map (#679, WorldMap of the prototype), drawn for the
// app: a train for the lines, a beehive for the fit, towers of stacks for the sort and a fountain
// under a 2048 tile for the merge. Each one stands on a contact shade and has its own slow motion;
// with reduced motion on, it stands still. A landmark is decoration: the sign of the world names
// it.

// The registry entry of each game declares the kind of its landmark (`WorldLook`), as it declares
// its colors (#298), so the map draws a landmark with no branch on the game id.

// The box of every landmark, in points of the drawing.
export const LANDMARK_WIDE = 140;
export const LANDMARK_HIGH = 116;

// The colors of the four worlds, in the order of the prototype.
const LINES = worldTone(0);
const FIT = worldTone(1);
const MERGE = worldTone(3);
// The gold of the 2048 tile.
const GOLD = palette.starOn;

// The points of a hexagon with a point on top, `radius` from `x`, `y`.
function hexagon(x: number, y: number, radius: number): string {
  return Array.from({ length: 6 }, (_, at) => {
    const angle = -Math.PI / 2 + (at * Math.PI) / 3;
    return `${x + radius * Math.cos(angle)},${y + radius * Math.sin(angle)}`;
  }).join(' ');
}

// One layer of a landmark: the drawing in the box of the landmark, moved by `style`.
// `origin` is the point about which the layer turns or grows, in shares of the box.
function Layer({
  size,
  style,
  origin,
  children,
}: {
  readonly size: number;
  readonly style?: ReturnType<typeof useAnimatedStyle>;
  readonly origin?: string;
  readonly children: ReactNode;
}) {
  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        origin === undefined ? null : { transformOrigin: origin },
        style,
      ]}
      pointerEvents="none"
    >
      <Svg
        width={size}
        height={(size * LANDMARK_HIGH) / LANDMARK_WIDE}
        viewBox={`0 0 ${LANDMARK_WIDE} ${LANDMARK_HIGH}`}
      >
        {children}
      </Svg>
    </Animated.View>
  );
}

// The shade below every landmark.
const Ground = () => <Ellipse cx={70} cy={107} rx={58} ry={6} fill={palette.shade} />;

// The landmark `kind`, `size` points wide.
export function Landmark({ kind, size = LANDMARK_WIDE }: { kind: LandmarkKind; size?: number }) {
  const box = { width: size, height: (size * LANDMARK_HIGH) / LANDMARK_WIDE };
  return (
    <View
      style={box}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Drawing kind={kind} size={size} />
    </View>
  );
}

// The drawing of `kind`. The last branch checks that `kind` is `never`, so a new member of
// `LandmarkKind` with no drawing fails `pnpm typecheck` until a branch draws it.
function Drawing({ kind, size }: { readonly kind: LandmarkKind; readonly size: number }) {
  if (kind === 'train') return <Train size={size} />;
  if (kind === 'towers') return <Towers size={size} />;
  if (kind === 'fountain') return <Fountain size={size} />;
  if (kind === 'hive') return <Hive size={size} />;
  const unknown: never = kind;
  throw new RangeError(`No drawing for the landmark ${String(unknown)}.`);
}

// The scale of the motion of a drawing `size` points wide, for a shift given in drawing points.
const scaleOf = (size: number) => size / LANDMARK_WIDE;

// A train of three wagons with hexagon cargo behind an orange engine: it chugs back and forth on
// its rails, and a puff of smoke rises from its chimney.
function Train({ size }: { readonly size: number }) {
  const chug = useLoop({ periodMs: 2600 });
  const puff = useLoop({ periodMs: 2600, bounce: false, rest: 0.5 });
  const k = scaleOf(size);
  const chugging = useAnimatedStyle(() => ({ transform: [{ translateX: 4 * k * chug.value }] }));
  const rising = useAnimatedStyle(() => ({
    opacity: 1 - puff.value,
    transform: [{ translateY: (6 - 18 * puff.value) * k }, { scale: 0.4 + puff.value }],
  }));
  const cargo = [pieceColors.red, palette.sun, pieceColors.blue];
  return (
    <>
      <Layer size={size}>
        <Ground />
        <Rect x={3} y={93} width={134} height={4} rx={2} fill={palette.woodDark} />
        {Array.from({ length: 10 }, (_, at) => (
          <Rect key={at} x={6 + at * 13} y={90} width={5} height={11} rx={2} fill={palette.wood} />
        ))}
      </Layer>
      <Layer size={size} style={chugging}>
        {cargo.map((color, at) => {
          const x = 5 + at * 29;
          return (
            <G key={color}>
              <Rect x={x} y={67} width={25} height={19} rx={4} fill={palette.wood} />
              <Polygon points={hexagon(x + 12.5, 57, 11)} fill={color} />
              <Ellipse cx={x + 6} cy={88} rx={3.8} ry={3.8} fill={palette.ink} />
              <Ellipse cx={x + 19} cy={88} rx={3.8} ry={3.8} fill={palette.ink} />
            </G>
          );
        })}
        <Rect x={94} y={53} width={40} height={33} rx={6} fill={LINES.tone} />
        <Rect x={97} y={41} width={20} height={15} rx={3} fill={LINES.tone} />
        <Rect x={101} y={59} width={13} height={10} rx={2} fill={palette.sky} />
        <Rect x={121} y={35} width={8} height={20} rx={2} fill={palette.ink} />
        <Ellipse cx={103} cy={88} rx={5} ry={5} fill={palette.ink} />
        <Ellipse cx={124} cy={88} rx={5} ry={5} fill={palette.ink} />
      </Layer>
      <Layer
        size={size}
        origin={`${(125 / LANDMARK_WIDE) * 100}% ${(25 / LANDMARK_HIGH) * 100}%`}
        style={rising}
      >
        <Ellipse cx={125} cy={25} rx={6} ry={6} fill={palette.panel} />
      </Layer>
    </>
  );
}

// A beehive of seven hexagon cells on a branch, with a bee that buzzes around it.
function Hive({ size }: { readonly size: number }) {
  const buzz = useLoop({ periodMs: 1800, bounce: false });
  const k = scaleOf(size);
  const flying = useAnimatedStyle(() => {
    const turn = buzz.value * Math.PI * 2;
    return {
      transform: [
        { translateX: -6 * k * Math.sin(turn) },
        { translateY: -4 * k * Math.sin(2 * turn) },
      ],
    };
  });
  const cell = 14;
  const wide = cell * Math.sqrt(3);
  const cells: readonly (readonly [number, number])[] = [
    [0, 0],
    [1, 0],
    [-1, 0],
    [0.5, 1],
    [-0.5, 1],
    [0.5, -1],
    [-0.5, -1],
  ];
  return (
    <>
      <Layer size={size}>
        <Ground />
        <Rect x={65} y={86} width={10} height={18} rx={3} fill={palette.woodDark} />
        {cells.map(([dx, dy], at) => (
          <Polygon
            key={at}
            points={hexagon(70 + dx * wide, 57 + dy * cell * 1.5, cell - 1.5)}
            fill={at === 4 ? palette.sunDeep : palette.sun}
          />
        ))}
        <Polygon points={hexagon(70 - wide / 2, 78, 6.5)} fill={palette.ink} />
        <Path d="M26 101 Q36 84 46 101 Z" fill={FIT.tone} />
        <Path d="M95 101 Q103 89 111 101 Z" fill={FIT.tone} />
      </Layer>
      <Layer size={size} style={flying}>
        <Ellipse cx={113} cy={22} rx={5} ry={3.4} fill={palette.white} />
        <Ellipse cx={120} cy={22} rx={5} ry={3.4} fill={palette.white} />
        <Ellipse cx={116} cy={29} rx={9} ry={6.5} fill={palette.sun} />
        <Rect x={113} y={23} width={3} height={12} fill={palette.ink} />
        <Rect x={118.5} y={23} width={3} height={12} fill={palette.ink} />
      </Layer>
    </>
  );
}

// Three towers of stacks of one color each on a wood base, and a red pennant on top that waves.
function Towers({ size }: { readonly size: number }) {
  const wave = useLoop({ periodMs: 1600 });
  const waving = useAnimatedStyle(() => ({ transform: [{ scaleX: 1 - 0.25 * wave.value }] }));
  const towers: readonly (readonly [number, string, number])[] = [
    [33, pieceColors.blue, 4],
    [70, pieceColors.pink, 6],
    [107, pieceColors.green, 3],
  ];
  return (
    <>
      <Layer size={size}>
        <Ground />
        <Rect x={10} y={95} width={120} height={9} rx={4} fill={palette.wood} />
        {towers.flatMap(([x, color, count]) =>
          Array.from({ length: count }, (_, at) => {
            const y = 86 - at * 11;
            return (
              <G key={`${x}-${at}`}>
                <Rect x={x - 15} y={y} width={30} height={9} rx={2} fill={color} />
                <Rect x={x - 15} y={y + 6} width={30} height={3} rx={1} fill={palette.shade} />
              </G>
            );
          }),
        )}
        <Rect x={69} y={8} width={2.5} height={19} fill={palette.woodDark} />
      </Layer>
      <Layer size={size} origin={`${(71.5 / LANDMARK_WIDE) * 100}% 0%`} style={waving}>
        <Polygon points="71.5,8 87,12.5 71.5,17" fill={palette.ribbon} />
      </Layer>
    </>
  );
}

// A fountain whose two jets meet under a floating 2048 tile, with sparkles that twinkle.
function Fountain({ size }: { readonly size: number }) {
  const jet = useLoop({ periodMs: 1400 });
  const float = useLoop({ periodMs: 2200 });
  const k = scaleOf(size);
  const pulsing = useAnimatedStyle(() => ({ transform: [{ scaleY: 1 - 0.12 * jet.value }] }));
  const floating = useAnimatedStyle(() => ({ transform: [{ translateY: -5 * k * float.value }] }));
  return (
    <>
      <Layer size={size}>
        <Ground />
        <Path d="M14 86 H126 L116 104 H24 Z" fill={palette.wood} />
        <Rect x={14} y={80} width={112} height={8} rx={3} fill={palette.woodLight} />
        <Rect x={22} y={84} width={96} height={4} rx={2} fill={MERGE.tone} />
      </Layer>
      <Layer size={size} origin={`50% ${(84 / LANDMARK_HIGH) * 100}%`} style={pulsing}>
        <Path
          d="M58 84 C56 61 41 53 35 70"
          stroke={MERGE.tone}
          strokeWidth={7}
          strokeLinecap="round"
          fill="none"
        />
        <Path
          d="M82 84 C84 61 99 53 105 70"
          stroke={MERGE.tone}
          strokeWidth={7}
          strokeLinecap="round"
          fill="none"
        />
        <Rect x={66} y={42} width={8} height={42} rx={4} fill={MERGE.tone} />
      </Layer>
      <Layer size={size} style={floating}>
        <Polygon points={hexagon(70, 26, 20)} fill={GOLD} />
        <SvgText
          x={70}
          y={30.5}
          fontFamily={FONT_FAMILY}
          fontSize={13}
          fill={palette.ink}
          textAnchor="middle"
        >
          2048
        </SvgText>
      </Layer>
      {(
        [
          [30, 66, 5, 0],
          [110, 63, 4, 700],
          [85, 50, 3.5, 1300],
          [52, 52, 3, 1900],
        ] as const
      ).map(([x, y, radius, delayMs]) => (
        <Sparkle key={x} x={x} y={y} radius={radius} delayMs={delayMs} size={size} />
      ))}
    </>
  );
}

// A small white four-point sparkle at `x`, `y` that grows in and fades out.
function Sparkle({
  x,
  y,
  radius,
  delayMs,
  size,
}: {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly delayMs: number;
  readonly size: number;
}) {
  const twinkle = useLoop({ periodMs: 2400, delayMs, rest: 1 });
  const shining = useTwinkle(twinkle);
  const thin = radius * 0.3;
  return (
    <Layer
      size={size}
      origin={`${(x / LANDMARK_WIDE) * 100}% ${(y / LANDMARK_HIGH) * 100}%`}
      style={shining}
    >
      <Polygon
        points={`${x},${y - radius} ${x + thin},${y - thin} ${x + radius},${y} ${x + thin},${y + thin} ${x},${y + radius} ${x - thin},${y + thin} ${x - radius},${y} ${x - thin},${y - thin}`}
        fill={palette.white}
      />
    </Layer>
  );
}

// The style of a twinkle: small and clear at both ends of the loop, full in its middle.
function useTwinkle(value: SharedValue<number>) {
  return useAnimatedStyle(() => ({
    opacity: value.value,
    transform: [{ scale: 0.2 + 0.8 * value.value }],
  }));
}
