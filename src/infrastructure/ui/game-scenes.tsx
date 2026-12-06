import { useEffect, useState, type ComponentType, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  StyleSheet,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Polygon, Rect } from 'react-native-svg';

import { palette, pieceColors, tones } from './theme';

// The scenes behind the game screen (#678), one for each game, as the Scene component of the
// team prototype: flat layers in the color of the world, clouds that drift very slowly and one
// thing that moves. Each registry entry pairs its game with one scene in its screen parts, so no
// screen names a variant, and a fifth game brings its own scene. The scenes take a name of their
// look, not of a game. They use only the color of their world at a few opacities, sun yellow,
// wood and white, so the board and the pieces stay the strongest part of the screen.
// A scene is decoration: it takes no touch and no screen reader focus. With the reduced-motion
// setting of the system on, nothing moves.
// Each scene draws on a canvas of 360 by 800 points that covers the screen and is clipped at the
// sides or at the top and bottom, as `preserveAspectRatio="xMidYMid slice"` does. The parts that
// move sit in their own views over the canvas, placed with the same scale once the scene knows
// its size, so the server render of the web export and the first client render are the same.
// They move with `Animated` of React Native, so the tests of the composition root, which read
// the registry, load no animation library.
// Source: AI (Claude Code) drew these scenes after the Scene component of the prototype design
// system (`design-system/components/Scene/README.md`). No code of the prototype carried over.

// The canvas of every scene.
const WIDTH = 360;
const HEIGHT = 800;
// The native driver does not exist on the web.
const NATIVE = Platform.OS !== 'web';
// A cloud crosses the screen in 38 s, as in the prototype.
const CLOUD_MS = 38_000;

// The place of the canvas on the screen: its scale and its offset.
interface Frame {
  readonly scale: number;
  readonly left: number;
  readonly top: number;
}

// The box of a moving part on the canvas.
interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

// The motion of a moving part, on a loop that goes from 0 to 1.
type Motion =
  // Crosses from `from` to `to` points of the canvas, starting at the share `phase` of the way.
  | { readonly kind: 'drift'; readonly from: number; readonly to: number; readonly phase: number }
  // Goes `dx` and `dy` points of the canvas and back.
  | { readonly kind: 'bob'; readonly dx: number; readonly dy: number }
  // Shrinks to 75 % of its width toward its left side and back, as a flag in the wind.
  | { readonly kind: 'wave' }
  // Grows in and fades out, starting at the share `phase` of the loop.
  | { readonly kind: 'twinkle'; readonly phase: number };

// Whether the reduced-motion setting of the system is on. It follows a later change.
function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let live = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((on) => {
      if (live) setReduced(on);
    });
    const change = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      live = false;
      change.remove();
    };
  }, []);
  return reduced;
}

// A value that goes from 0 to 1 in `ms` and starts again, or stays at 0 when `still`.
function useLoop(ms: number, still: boolean, smooth: boolean): Animated.Value {
  const [value] = useState(() => new Animated.Value(0));
  useEffect(() => {
    value.setValue(0);
    if (still) return undefined;
    const loop = Animated.loop(
      Animated.timing(value, {
        toValue: 1,
        duration: ms,
        easing: smooth ? Easing.inOut(Easing.sin) : Easing.linear,
        useNativeDriver: NATIVE,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [value, ms, still, smooth]);
  return value;
}

// The transform and the opacity of `motion` at the loop value `value`, in screen points.
function motionStyle(value: Animated.Value, motion: Motion, frame: Frame, box: Box) {
  switch (motion.kind) {
    case 'drift': {
      const { from, to, phase } = motion;
      const start = from + (to - from) * phase;
      // The loop starts at the phase, reaches the end, jumps back to the start of the way
      // and comes back to the phase.
      const turn = Math.min(0.999, Math.max(0.001, 1 - phase));
      return {
        transform: [
          {
            translateX: value.interpolate({
              inputRange: [0, turn, turn + 0.0001, 1],
              outputRange: [start, to, from, start].map((x) => (x - box.x) * frame.scale),
            }),
          },
        ],
      };
    }
    case 'bob':
      return {
        transform: [
          {
            translateX: value.interpolate({
              inputRange: [0, 0.5, 1],
              outputRange: [0, motion.dx * frame.scale, 0],
            }),
          },
          {
            translateY: value.interpolate({
              inputRange: [0, 0.5, 1],
              outputRange: [0, motion.dy * frame.scale, 0],
            }),
          },
        ],
      };
    case 'wave':
      return {
        transformOrigin: 'left center',
        transform: [
          { scaleX: value.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0.75, 1] }) },
        ],
      };
    case 'twinkle': {
      const peak = (motion.phase + 0.5) % 1;
      const points = [0, peak, 1].sort((a, b) => a - b);
      // The share of the full sparkle at the loop value `x`, on a loop with no jump at its end.
      const at = (x: number) => {
        const gap = Math.abs(x - peak);
        return 1 - Math.min(1, Math.min(gap, 1 - gap) * 2);
      };
      return {
        opacity: value.interpolate({ inputRange: points, outputRange: points.map(at) }),
        transform: [
          {
            scale: value.interpolate({
              inputRange: points,
              outputRange: points.map((x) => 0.2 + 0.8 * at(x)),
            }),
          },
        ],
      };
    }
  }
}

// One moving part of a scene: `children` drawn on the box `box` of the canvas, in points of
// the canvas from the corner of the box, with the motion `motion` over `ms`.
function Moving({
  frame,
  box,
  motion,
  ms,
  still,
  smooth = false,
  children,
}: {
  readonly frame: Frame;
  readonly box: Box;
  readonly motion: Motion;
  readonly ms: number;
  readonly still: boolean;
  readonly smooth?: boolean;
  readonly children: ReactNode;
}) {
  const value = useLoop(ms, still, smooth);
  const width = box.width * frame.scale;
  const height = box.height * frame.scale;
  return (
    <Animated.View
      style={[
        styles.moving,
        {
          left: frame.left + box.x * frame.scale,
          top: frame.top + box.y * frame.scale,
          width,
          height,
        },
        // A still sparkle shows whole, and every other still part stays at the start of its loop.
        still && motion.kind === 'twinkle' ? undefined : motionStyle(value, motion, frame, box),
      ]}
    >
      <Svg width={width} height={height} viewBox={`0 0 ${box.width} ${box.height}`}>
        {children}
      </Svg>
    </Animated.View>
  );
}

// A cloud of two white ovals, `size` times the size of the cloud of the canvas.
function CloudShape({ size }: { readonly size: number }) {
  return (
    <G>
      <Ellipse cx={34 * size} cy={20 * size} rx={34 * size} ry={12 * size} fill={palette.white} />
      <Ellipse cx={56 * size} cy={12 * size} rx={20 * size} ry={12 * size} fill={palette.white} />
    </G>
  );
}

// The moving parts of one scene, which it draws once it knows the frame of the canvas.
type Movers = (frame: Frame, still: boolean) => ReactNode;

// Two clouds that drift across the sky, at the heights `first` and `second` of the canvas.
function clouds(frame: Frame, still: boolean, first: number, second: number): ReactNode {
  return (
    <>
      <Moving
        frame={frame}
        box={{ x: 0, y: first, width: 80, height: 36 }}
        motion={{ kind: 'drift', from: -80, to: WIDTH, phase: 0.2 }}
        ms={CLOUD_MS}
        still={still}
      >
        <CloudShape size={1} />
      </Moving>
      <Moving
        frame={frame}
        box={{ x: 0, y: second, width: 64, height: 30 }}
        motion={{ kind: 'drift', from: -80, to: WIDTH, phase: 0.65 }}
        ms={CLOUD_MS}
        still={still}
      >
        <CloudShape size={0.8} />
      </Moving>
    </>
  );
}

// The frame of the canvas in a scene of `width` by `height` points: the canvas covers the scene.
function frameOf(width: number, height: number): Frame {
  const scale = Math.max(width / WIDTH, height / HEIGHT);
  return {
    scale,
    left: (width - WIDTH * scale) / 2,
    top: (height - HEIGHT * scale) / 2,
  };
}

// A scene: the background `background`, the still drawing `art` on the canvas and the moving
// parts `movers` over it.
function Scene({
  background,
  art,
  movers,
}: {
  readonly background: string;
  readonly art: ReactNode;
  readonly movers: Movers;
}) {
  const still = useReducedMotion();
  const [frame, setFrame] = useState<Frame | undefined>(undefined);
  const measure = ({ nativeEvent: { layout } }: LayoutChangeEvent) =>
    setFrame(frameOf(layout.width, layout.height));
  return (
    <View
      testID="game-scene"
      onLayout={measure}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.scene, { backgroundColor: background }]}
    >
      <Svg
        width="100%"
        height="100%"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="xMidYMid slice"
        style={StyleSheet.absoluteFill}
      >
        {art}
      </Svg>
      {frame === undefined ? null : movers(frame, still)}
    </View>
  );
}

// The points of a hexagon with a point at the top, of radius `r` around (`x`, `y`).
function hexPoints(x: number, y: number, r: number, flat = false): string {
  return Array.from({ length: 6 }, (_, i) => {
    const angle = (Math.PI / 3) * i + (flat ? 0 : -Math.PI / 2);
    return `${x + r * Math.cos(angle)},${y + r * Math.sin(angle)}`;
  }).join(' ');
}

// The desert sunset: a large sun, two ranges of hills and rails along the ground. A small train
// crosses from one side to the other every 14 s.
export function SunsetScene() {
  const { tone, wash } = tones.orange;
  return (
    <Scene
      background={wash}
      art={
        <>
          <Circle cx={258} cy={196} r={76} fill={palette.sun} opacity={0.85} />
          <Polygon
            points="0,566 54,478 118,536 186,446 254,526 316,462 360,506 360,800 0,800"
            fill={tone}
            opacity={0.28}
          />
          <Path d="M0 646 C 96 594, 206 626, 360 584 L360 800 L0 800Z" fill={tone} opacity={0.45} />
          <Rect x={0} y={700} width={WIDTH} height={5} fill={palette.woodDark} opacity={0.5} />
          <Rect x={0} y={705} width={WIDTH} height={95} fill={palette.woodLight} opacity={0.45} />
        </>
      }
      movers={(frame, still) => (
        <>
          {clouds(frame, still, 96, 284)}
          <Moving
            frame={frame}
            box={{ x: 0, y: 670, width: 150, height: 30 }}
            motion={{ kind: 'drift', from: -170, to: WIDTH + 20, phase: 0.1 }}
            ms={14_000}
            still={still}
          >
            <Rect x={0} y={2} width={56} height={26} rx={5} fill={tone} />
            <Rect x={62} y={6} width={40} height={22} rx={5} fill={tone} opacity={0.8} />
            <Rect x={108} y={6} width={40} height={22} rx={5} fill={tone} opacity={0.8} />
          </Moving>
        </>
      )}
    />
  );
}

// The mint field: a branch from the top with a beehive hanging from it, flowers in the grass,
// and a bee that buzzes near the hive.
export function MeadowScene() {
  const { tone, wash } = tones.green;
  const hive = [
    [228, 142],
    [252, 142],
    [216, 162],
    [240, 162],
    [264, 162],
    [240, 182],
  ];
  const flowers = [
    [42, 664],
    [98, 694],
    [182, 704],
    [298, 656],
    [332, 702],
  ];
  return (
    <Scene
      background={wash}
      art={
        <>
          <Path
            d="M304 0 C 298 58, 246 82, 240 124"
            fill="none"
            stroke={palette.woodDark}
            strokeWidth={7}
            strokeLinecap="round"
            opacity={0.7}
          />
          {hive.map(([x, y]) => (
            <Polygon
              key={`${x},${y}`}
              points={hexPoints(x, y, 13)}
              fill={palette.sun}
              opacity={0.9}
            />
          ))}
          <Path
            d="M0 624 C 120 584, 240 644, 360 604 L360 800 L0 800Z"
            fill={tone}
            opacity={0.35}
          />
          <Path
            d="M0 694 C 120 664, 260 704, 360 674 L360 800 L0 800Z"
            fill={tone}
            opacity={0.55}
          />
          {flowers.map(([x, y], index) => (
            <G key={`${x},${y}`}>
              <Rect x={x - 2} y={y} width={4} height={40} fill={tone} />
              {Array.from({ length: 5 }, (_, petal) => {
                const angle = (petal * 2 * Math.PI) / 5;
                return (
                  <Circle
                    key={petal}
                    cx={x + 9 * Math.cos(angle)}
                    cy={y + 9 * Math.sin(angle)}
                    r={7}
                    fill={index % 2 === 1 ? palette.white : pieceColors.pink}
                  />
                );
              })}
              <Circle cx={x} cy={y} r={5} fill={palette.sun} />
            </G>
          ))}
        </>
      }
      movers={(frame, still) => (
        <>
          {clouds(frame, still, 106, 206)}
          <Moving
            frame={frame}
            box={{ x: 150, y: 236, width: 20, height: 22 }}
            motion={{ kind: 'bob', dx: 10, dy: -6 }}
            ms={2_200}
            still={still}
            smooth
          >
            <Ellipse cx={10} cy={15} rx={8} ry={6} fill={palette.sun} />
            <Rect x={7} y={10} width={3} height={11} fill={palette.ink} />
            <Ellipse cx={8} cy={7} rx={5} ry={3} fill={palette.white} />
          </Moving>
        </>
      )}
    />
  );
}

// The pink city: towers of stacked floors with light stripes, and a flag on the tallest tower
// that waves in the wind.
export function CityScene() {
  const { tone, wash } = tones.pink;
  const towers = [
    [10, 472, 54],
    [70, 412, 46],
    [122, 502, 50],
    [180, 382, 58],
    [246, 452, 48],
    [300, 402, 60],
  ];
  return (
    <Scene
      background={wash}
      art={
        <>
          {towers.map(([x, y, width], index) => (
            <G key={x}>
              <Rect
                x={x}
                y={y}
                width={width}
                height={HEIGHT - y}
                fill={tone}
                opacity={index % 2 === 1 ? 0.3 : 0.45}
              />
              {Array.from({ length: Math.floor((HEIGHT - 40 - y - 14) / 26) + 1 }, (_, floor) => (
                <Rect
                  key={floor}
                  x={x + 6}
                  y={y + 14 + floor * 26}
                  width={width - 12}
                  height={4}
                  fill={palette.white}
                  opacity={0.35}
                />
              ))}
            </G>
          ))}
          <Rect x={207} y={352} width={3} height={30} fill={palette.woodDark} />
        </>
      }
      movers={(frame, still) => (
        <>
          {clouds(frame, still, 126, 76)}
          <Moving
            frame={frame}
            box={{ x: 210, y: 352, width: 22, height: 12 }}
            motion={{ kind: 'wave' }}
            ms={1_200}
            still={still}
            smooth
          >
            <Polygon points="0,0 22,6 0,12" fill={palette.ribbon} />
          </Moving>
        </>
      )}
    />
  );
}

// The pale blue sky over a plaza of hexagonal tiles with a fountain, and sparkles that twinkle.
export function SkyScene() {
  const { tone, wash } = tones.blue;
  const tiles: (readonly [number, number])[] = [];
  for (let y = 620; y < HEIGHT + 20; y += 34) {
    for (let x = 0; x < WIDTH + 20; x += 40) tiles.push([x + ((y - 620) % 68 === 0 ? 0 : 20), y]);
  }
  const sparkles = [
    [60, 120, 0],
    [300, 160, 0.33],
    [210, 90, 0.66],
    [110, 300, 0.9],
    [320, 380, 0.16],
  ];
  return (
    <Scene
      background={wash}
      art={
        <>
          <Path d="M0 604 L360 562 L360 800 L0 800Z" fill={palette.white} opacity={0.35} />
          {tiles.map(([x, y]) => (
            <Polygon
              key={`${x},${y}`}
              points={hexPoints(x, y, 14, true)}
              fill={tone}
              opacity={0.14}
            />
          ))}
          <Path d="M122 642 h116 l-12 30 h-92z" fill={tone} opacity={0.45} />
          <Rect x={174} y={562} width={12} height={80} rx={6} fill={tone} opacity={0.45} />
        </>
      }
      movers={(frame, still) => (
        <>
          {clouds(frame, still, 136, 226)}
          {sparkles.map(([x, y, phase]) => (
            <Moving
              key={`${x},${y}`}
              frame={frame}
              box={{ x: x - 7, y: y - 7, width: 14, height: 14 }}
              motion={{ kind: 'twinkle', phase }}
              ms={2_400}
              still={still}
            >
              <Path d="M7 0 L9 5 L14 7 L9 9 L7 14 L5 9 L0 7 L5 5 Z" fill={palette.white} />
            </Moving>
          ))}
        </>
      )}
    />
  );
}

// The scene of one game, as the screen parts of its registry entry name it.
export type GameScene = ComponentType;

const styles = StyleSheet.create({
  scene: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
  },
  moving: {
    position: 'absolute',
  },
});
