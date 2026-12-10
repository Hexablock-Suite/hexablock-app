import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  cancelAnimation,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { Hexagon } from './hex-stone';
import { easeBounce, easeIn, easeOut, useMotion } from './motion';
import { duration, palette, pieceColors } from './theme';

// The curtain of hexagons between two large screens (#295, Transition of the team prototype):
// tiles of the eight piece colors grow on a diagonal wave from the top left until they cover the
// window, the route changes under them, and they shrink on the same wave to uncover the new screen.
// The routes take it from home to the map, from a zone sign to a game with no levels and from a
// level tile to its game, as the prototype does. A second press while the curtain runs does not
// navigate again. With reduced motion on, the curtain is a cut: the route changes at once.
// It is a part of the screens with no rule: it only times a navigation that the route asks for.
// Source: AI (Claude Code) wrote the grid of tiles and the diagonal wave after the Transition of
// the team prototype. The record names no other outside source (docs/ai-usage-log.md, row of
// 2026-12-06, #295).

// The circumradius of one tile and the step of the grid, as in the prototype.
const RADIUS = 30;
const TILE_WIDTH = RADIUS * Math.sqrt(3);
// The time that one tile takes to grow or to shrink, and the longest delay of the wave.
const TILE_MS = 260;
const WAVE_MS = 380;
// The cover ends when the last tile has grown.
const COVER_MS = TILE_MS + WAVE_MS;
// The time that the new route takes to draw under the curtain before it starts to uncover it.
const SETTLE_MS = 80;
// The largest scale of a tile, so that two tiles overlap and no gap shows.
const COVERED_SCALE = 1.08;
// The piece colors in the order of the prototype. Tile `i` takes the color `(7 × i) mod 8`.
const COLORS = [
  pieceColors.red,
  pieceColors.orange,
  palette.sun,
  pieceColors.green,
  pieceColors.teal,
  pieceColors.blue,
  pieceColors.purple,
  pieceColors.pink,
];

type Phase = 'idle' | 'cover' | 'reveal';

interface Curtain {
  // Runs `navigate` under the curtain, or at once with reduced motion on. A call while the
  // curtain runs does nothing.
  readonly go: (navigate: () => void) => void;
  // The milliseconds until the curtain has uncovered the new screen, 0 with no curtain.
  readonly revealDelay: () => number;
}

// With no provider, as in a screen drawn alone, the route changes at once.
const CurtainContext = createContext<Curtain>({
  go: (navigate) => navigate(),
  revealDelay: () => 0,
});

// The curtain of the routes below it.
export function useCurtain(): Curtain {
  return useContext(CurtainContext);
}

// The provider of the curtain. It draws the routes and, while a curtain runs, the tiles over them.
// The tiles take every press, so nothing under the curtain answers a press.
export function CurtainProvider({ children }: { readonly children: ReactNode }) {
  const motion = useMotion();
  const [phase, setPhase] = useState<Phase>('idle');
  const busy = useRef(false);
  const revealUntil = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const go = useCallback(
    (navigate: () => void) => {
      if (busy.current) return;
      if (!motion) {
        navigate();
        return;
      }
      busy.current = true;
      setPhase('cover');
      const later = (ms: number, step: () => void) => {
        timers.current.push(setTimeout(step, ms));
      };
      later(COVER_MS, () => {
        navigate();
        revealUntil.current = Date.now() + SETTLE_MS + COVER_MS;
        later(SETTLE_MS, () => {
          setPhase('reveal');
          later(COVER_MS, () => {
            timers.current = [];
            busy.current = false;
            setPhase('idle');
          });
        });
      });
    },
    [motion],
  );
  const value = useMemo<Curtain>(
    () => ({ go, revealDelay: () => Math.max(0, revealUntil.current - Date.now()) }),
    [go],
  );
  return (
    <CurtainContext.Provider value={value}>
      <View style={styles.root}>
        {children}
        {phase === 'idle' ? null : <Tiles phase={phase} />}
      </View>
    </CurtainContext.Provider>
  );
}

// The tiles of the curtain on a grid of pointy-top hexagons that covers the window: the odd rows
// shift by half a tile. Each tile waits for its place on the diagonal from the top left.
function Tiles({ phase }: { readonly phase: Exclude<Phase, 'idle'> }) {
  const { width, height } = useWindowDimensions();
  const [tiles] = useState(() => {
    const centers: { x: number; y: number; delay: number }[] = [];
    for (let row = 0, y = 0; y < height + RADIUS * 2; row++, y += RADIUS * 1.5) {
      for (let x = row % 2 === 1 ? TILE_WIDTH / 2 : 0; x < width + TILE_WIDTH; x += TILE_WIDTH) {
        centers.push({ x, y, delay: ((x + y) / (width + height)) * WAVE_MS });
      }
    }
    return centers;
  });
  return (
    <View
      style={styles.curtain}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {tiles.map((tile, at) => (
        <Tile key={at} {...tile} color={COLORS[(at * 7) % COLORS.length]} phase={phase} />
      ))}
    </View>
  );
}

// One tile: it grows with a bounce to cover, and shrinks speeding up to uncover (motion tokens).
// It is the `Hexagon` of the stones, turned by 90 degrees so that a vertex points up, as in the
// prototype, and one point larger than the grid, so that two tiles meet with no gap.
function Tile({
  x,
  y,
  delay,
  color,
  phase,
}: {
  readonly x: number;
  readonly y: number;
  readonly delay: number;
  readonly color: string;
  readonly phase: Exclude<Phase, 'idle'>;
}) {
  const scale = useSharedValue(phase === 'cover' ? 0 : COVERED_SCALE);
  useEffect(() => {
    const covering = phase === 'cover';
    scale.value = withDelay(
      delay,
      withTiming(covering ? COVERED_SCALE : 0, {
        duration: TILE_MS,
        easing: covering ? easeBounce : easeIn,
      }),
    );
    return () => cancelAnimation(scale);
  }, [phase, delay, scale]);
  const grown = useAnimatedStyle(() => ({
    transform: [{ rotate: '90deg' }, { scale: scale.value }],
  }));
  const size = 2 * (RADIUS + 1);
  const high = (size / 2) * Math.sqrt(3);
  return (
    <Animated.View style={[styles.tile, { left: x - size / 2, top: y - high / 2 }, grown]}>
      <Hexagon size={size} color={color} />
    </Animated.View>
  );
}

// Each screen fades in when it opens (#295): the layout of every route of the stack on the web,
// where the stack has no animation of its own. With reduced motion on, it shows at once.
export function ScreenFade({ children }: { readonly children: ReactNode }) {
  const motion = useMotion();
  return (
    <Animated.View
      style={styles.root}
      {...(motion ? { entering: FadeIn.duration(duration.base).easing(easeOut) } : {})}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  curtain: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
  },
  tile: {
    position: 'absolute',
  },
});
