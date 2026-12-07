import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Ellipse, Path, Polygon, Rect } from 'react-native-svg';

import { Hexi } from './hexi';
import { Icon } from './icon-button';
import { LANDMARK_HIGH, LANDMARK_WIDE, Landmark } from './landmarks';
import { useLoop } from './loop';
import { palette, type LandmarkKind, display, pieceColors } from './theme';
import { useTap } from './use-tap';

// The living world map of the prototype (#679, WorldMap), drawn for the app: an island with a path
// of hexagon stones that climbs from the grass, one world per game with its animated landmark and
// its sign, clouds and birds that cross the sky, a cart with a piece that rolls along the path, and
// Hexi at the start of the path. The drawing has a canvas of 360 by 700 points. It fits the window
// by its width or its height, sits at the bottom, and its sky, hills and grass reach past the
// canvas, so they fill any window. With reduced motion on, nothing moves.

const CANVAS_WIDE = 360;
const CANVAS_HIGH = 700;

// The place of each world on the canvas, from the bottom: the left corner of its landmark.
// A fifth world takes the place of the first one again, 4 x 112 = 448 points higher: the four
// places times `ROW`.
const WORLDS: readonly (readonly [number, number])[] = [
  [14, 488],
  [204, 378],
  [14, 262],
  [204, 150],
];
const WORLD_SCALE = 0.95;
const ROW = 112;

// The stones of the path, from the start at the bottom to the last world.
const PATH: readonly (readonly [number, number])[] = [
  [200, 676],
  [226, 640],
  [205, 604],
  [250, 572],
  [262, 520],
  [214, 476],
  [160, 466],
  [115, 444],
  [96, 400],
  [130, 366],
  [185, 350],
  [240, 330],
  [262, 290],
  [250, 256],
];

// The place of the world at `position` on the canvas.
export function worldPlace(position: number): { readonly x: number; readonly y: number } {
  const [x, y] = WORLDS[position % WORLDS.length];
  return { x, y: y - Math.floor(position / WORLDS.length) * WORLDS.length * ROW };
}

// The scale and the offset that fit the canvas in a window `width` by `height`: it fits by the
// width or by the height and sits at the bottom of the window, in the middle.
function fitOf(width: number, height: number) {
  const scale = Math.min(width / CANVAS_WIDE, height / CANVAS_HIGH);
  return { scale, left: (width - CANVAS_WIDE * scale) / 2, top: height - CANVAS_HIGH * scale };
}

// One world of the map as the map shows it: its landmark, the texts of its sign and the press
// that opens its zone sign. `selected` lifts the world while its zone sign is open.
export interface MapWorld {
  readonly key: string;
  readonly landmark: LandmarkKind;
  readonly place: string;
  // The name of the game, the smaller subtitle of the sign under the place (#679).
  readonly name: string;
  // The last line of the sign: the stars of the world, or its best score, or nothing.
  readonly stars?: number;
  readonly best?: string;
  // The name of the button for the screen reader.
  readonly label: string;
  readonly selected: boolean;
  readonly onPress: () => void;
}

export function WorldMap({
  worlds,
  hud,
  children,
}: {
  readonly worlds: readonly MapWorld[];
  // The counter and the buttons at the top, over the sky.
  readonly hud: ReactNode;
  // The zone sign and any overlay, over the map.
  readonly children?: ReactNode;
}) {
  const { width, height } = useWindowDimensions();
  const fit = fitOf(width, height);
  // The box of a point of the canvas in the window.
  const at = (x: number, y: number) => ({
    left: fit.left + x * fit.scale,
    top: fit.top + y * fit.scale,
  });
  const viewBox = `${-fit.left / fit.scale} ${-fit.top / fit.scale} ${width / fit.scale} ${height / fit.scale}`;
  return (
    <View style={styles.map}>
      <Svg
        style={StyleSheet.absoluteFill}
        viewBox={viewBox}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Scenery />
      </Svg>
      <Sky scale={fit.scale} left={fit.left} top={fit.top} width={width} />
      <Cart scale={fit.scale} left={fit.left} top={fit.top} />
      {worlds.map((world, position) => {
        const place = worldPlace(position);
        return <World key={world.key} world={world} scale={fit.scale} box={at(place.x, place.y)} />;
      })}
      <View style={[styles.hexi, at(150, 620)]} pointerEvents="none">
        <Hexi size={52 * fit.scale} />
      </View>
      {hud}
      {children}
    </View>
  );
}

// The still parts of the scene: the sky past the canvas, the hills, the grass, its shaded band and
// the stones of the path. They reach far past the canvas, so a wide or tall window shows no edge.
function Scenery() {
  return (
    <>
      <Rect x={-2000} y={-2000} width={4360} height={4700} fill={palette.sky} />
      <Path
        d="M-2000 200 L-120 120 L-20 200 L60 110 L130 190 L200 100 L290 180 L380 120 L470 190 L2360 120 L2360 230 L-2000 230 Z"
        fill={palette.hill}
      />
      <Path
        d="M-2000 205 C-100 160 80 150 180 150 C280 150 460 160 2360 205 L2360 2700 L-2000 2700 Z"
        fill={palette.grass}
      />
      <Path
        d="M-2000 432 C120 400 240 440 2360 402 L2360 2700 L-2000 2700 Z"
        fill={palette.grassShade}
        opacity={0.35}
      />
      {PATH.map(([x, y]) => (
        <Polygon key={`${x},${y}`} points={stone(x, y, 11)} fill={palette.panelTan} />
      ))}
    </>
  );
}

// The points of a flat-topped hexagon stone `radius` from `x`, `y`.
function stone(x: number, y: number, radius: number): string {
  return Array.from({ length: 6 }, (_, at) => {
    const angle = (at * Math.PI) / 3;
    return `${x + radius * Math.cos(angle)},${y + radius * Math.sin(angle)}`;
  }).join(' ');
}

interface Fit {
  readonly scale: number;
  readonly left: number;
  readonly top: number;
}

// The clouds that drift across the sky and the birds that fly over the hills.
function Sky({ scale, left, top, width }: Fit & { readonly width: number }) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {(
        [
          [60, 1, 0],
          [96, 0.8, 14_000],
          [140, 0.6, 26_000],
        ] as const
      ).map(([y, size, delayMs]) => (
        <Drifter
          key={y}
          periodMs={38_000}
          delayMs={delayMs}
          from={-80}
          to={width + 40}
          top={top + (y - 14) * scale}
          rest={left + (y * 1.4 - 40) * scale}
        >
          <Svg width={70 * size * scale} height={28 * size * scale} viewBox="0 0 70 28">
            <Ellipse cx={30} cy={18} rx={30} ry={10} fill={palette.panel} />
            <Ellipse cx={48} cy={11} rx={18} ry={10} fill={palette.panel} />
          </Svg>
        </Drifter>
      ))}
      {(
        [
          [70, 0],
          [96, 6000],
          [84, 11_000],
        ] as const
      ).map(([y, delayMs]) => (
        <Drifter
          key={y}
          periodMs={22_000}
          delayMs={delayMs}
          from={-40}
          to={width + 40}
          top={top + (y - 8) * scale}
          rest={left + (y + 40) * scale}
        >
          <Bird scale={scale} />
        </Drifter>
      ))}
    </View>
  );
}

// A part of the sky that drifts from `from` to `to` across the window, again and again. With
// reduced motion on, it stays at `rest`.
function Drifter({
  periodMs,
  delayMs,
  from,
  to,
  top,
  rest,
  children,
}: {
  readonly periodMs: number;
  readonly delayMs: number;
  readonly from: number;
  readonly to: number;
  readonly top: number;
  readonly rest: number;
  readonly children: ReactNode;
}) {
  const drift = useLoop({ periodMs, delayMs, bounce: false, linear: true, rest: -1 });
  const drifting = useAnimatedStyle(() => ({
    transform: [{ translateX: drift.value < 0 ? rest : from + (to - from) * drift.value }],
  }));
  return <Animated.View style={[styles.drifter, { top }, drifting]}>{children}</Animated.View>;
}

// A bird that flaps its wings.
function Bird({ scale }: { readonly scale: number }) {
  const flap = useLoop({ periodMs: 1000 });
  const flapping = useAnimatedStyle(() => ({ transform: [{ scaleY: 1 - 0.6 * flap.value }] }));
  return (
    <Animated.View style={flapping}>
      <Svg width={26 * scale} height={12 * scale} viewBox="0 0 26 12">
        <Path
          d="M1 9 Q7 2 13 9 Q19 2 25 9"
          stroke={palette.ink}
          strokeWidth={2.5}
          strokeLinecap="round"
          fill="none"
        />
      </Svg>
    </Animated.View>
  );
}

// The length of each step of the path and of the whole path, for the ride of the cart.
const STEPS = PATH.slice(1).map(([x, y], at) => Math.hypot(x - PATH[at][0], y - PATH[at][1]));
const PATH_LENGTH = STEPS.reduce((sum, step) => sum + step, 0);

// A wood cart with a teal piece that rolls along the path, from the start to the last world, in
// 26 seconds, and starts again. With reduced motion on, it waits at the start of the path.
function Cart({ scale, left, top }: Fit) {
  const ride = useLoop({ periodMs: 26_000, bounce: false, linear: true });
  const xs = PATH.map(([x]) => x);
  const ys = PATH.map(([, y]) => y);
  const steps = STEPS;
  const total = PATH_LENGTH;
  const rolling = useAnimatedStyle(() => {
    let rest = ride.value * total;
    let at = 0;
    while (at < steps.length - 1 && rest > steps[at]) {
      rest -= steps[at];
      at += 1;
    }
    const share = steps[at] === 0 ? 0 : Math.min(1, rest / steps[at]);
    const x = xs[at] + (xs[at + 1] - xs[at]) * share;
    const y = ys[at] + (ys[at + 1] - ys[at]) * share;
    return {
      transform: [{ translateX: left + (x - 10) * scale }, { translateY: top + (y - 20) * scale }],
    };
  });
  return (
    <Animated.View style={[styles.cart, rolling]} pointerEvents="none">
      <Svg width={20 * scale} height={21 * scale} viewBox="0 -5 20 21">
        <Polygon points={stone(10, 2, 6.5)} fill={pieceColors.teal} transform="rotate(30 10 2)" />
        <Rect x={0} y={6} width={20} height={9} rx={3} fill={palette.wood} />
        <Ellipse cx={5} cy={15.5} rx={3.2} ry={3.2} fill={palette.ink} />
        <Ellipse cx={15} cy={15.5} rx={3.2} ry={3.2} fill={palette.ink} />
      </Svg>
    </Animated.View>
  );
}

// The size of the sign of a world on the canvas.
const SIGN_WIDE = 124;
const SIGN_HIGH = 54;

// One world: its landmark and its wood sign, in one button. A selected world rises a little.
function World({
  world,
  scale,
  box,
}: {
  readonly world: MapWorld;
  readonly scale: number;
  readonly box: { readonly left: number; readonly top: number };
}) {
  const landmark = LANDMARK_WIDE * WORLD_SCALE * scale;
  const landmarkHigh = LANDMARK_HIGH * WORLD_SCALE * scale;
  const tapped = useTap(world.onPress);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={world.label}
      accessibilityState={{ selected: world.selected }}
      onPress={tapped}
      style={[styles.world, box, { width: landmark }]}
    >
      {({ pressed }) => (
        <View
          style={{
            transform: [
              { translateY: world.selected || pressed ? -4 : 0 },
              { scale: world.selected || pressed ? 1.04 : 1 },
            ],
          }}
        >
          <Landmark kind={world.landmark} size={landmark} />
          <View
            style={[
              styles.sign,
              {
                marginTop: 4 * scale - (landmarkHigh - 110 * WORLD_SCALE * scale),
                marginLeft: 6 * scale,
                width: SIGN_WIDE * scale,
                minHeight: SIGN_HIGH * scale,
                borderRadius: 8 * scale,
                padding: 5 * scale,
                boxShadow: `0 ${3 * scale}px 0 ${palette.woodDark}`,
              },
            ]}
          >
            <View
              style={[styles.signPanel, { borderRadius: 5 * scale, paddingVertical: 2 * scale }]}
            >
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[
                  styles.signTitle,
                  { fontSize: (world.place.length > 12 ? 13 : 15) * scale },
                ]}
              >
                {world.place}
              </Text>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[styles.signGame, { fontSize: 10 * scale }]}
              >
                {world.name}
              </Text>
              <SignLine world={world} scale={scale} />
            </View>
          </View>
        </View>
      )}
    </Pressable>
  );
}

// The last line of the sign of a world: its stars, or its best score, or nothing. The name of
// the game is the subtitle above it.
function SignLine({ world, scale }: { readonly world: MapWorld; readonly scale: number }) {
  if (world.stars !== undefined) {
    return (
      <View style={styles.signLine}>
        <Icon name="star" size={15 * scale} color={palette.starOn} />
        <Text style={[styles.signValue, { fontSize: 14 * scale }]}>{world.stars}</Text>
      </View>
    );
  }
  if (world.best === undefined) return null;
  return (
    <Text numberOfLines={1} style={[styles.signValue, { fontSize: 12 * scale }]}>
      {world.best}
    </Text>
  );
}

const styles = StyleSheet.create({
  map: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: palette.sky,
  },
  hexi: {
    position: 'absolute',
  },
  drifter: {
    position: 'absolute',
    left: 0,
  },
  cart: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  world: {
    position: 'absolute',
    minHeight: 44,
  },
  sign: {
    backgroundColor: palette.wood,
  },
  signPanel: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.panel,
  },
  signTitle: {
    color: palette.ink,
    ...display,
    textAlign: 'center',
  },
  signLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  signGame: {
    color: palette.inkMuted,
    ...display,
    letterSpacing: 0.3,
    textAlign: 'center',
  },
  signValue: {
    color: palette.inkMuted,
    ...display,
    textAlign: 'center',
  },
});
