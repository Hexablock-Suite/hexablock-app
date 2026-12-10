import { StyleSheet } from 'react-native';
import Svg, { G, Polygon } from 'react-native-svg';

import { frameOf, type BoardLayout, type ScreenPoint } from '../../adapters/board/board-layout';
import { palette } from '../ui/theme';

// The room that the platform takes around the frame of the board, in points: on each side,
// and also below, where its thickness and its shadow are.
interface PlatformRoom {
  readonly side: number;
  readonly below: number;
}

// The measures of the platform of a board whose cells reach `reach` points from their center to
// their farthest corner, with an inner circle of the diameter `inner` (#678). The platform grows
// past the outline of each cell by 14 % of the reach on each side, so two neighbor cells overlap
// and the stone has no gap. Its thickness is a third of the reach, at least 5 points, and its
// shadow falls a bit lower. The measures read only the outline, so they fit every figure.
function measuresOf(reach: number, inner: number) {
  const margin = reach * 0.14;
  const thick = Math.max(5, reach * 0.34);
  const shadow = thick + reach * 0.35;
  return { grow: 1 + margin / (inner / 2), margin, thick, shadow };
}

// The room of the platform of `layout` around the frame of the board.
function platformRoom<TCoord>(layout: BoardLayout<TCoord>, sample: TCoord): PlatformRoom {
  const { margin, shadow } = measuresOf(reachOf(layout.outlineOf(sample)), layout.cellSize());
  return { side: Math.ceil(margin + 2), below: Math.ceil(margin + 2 + shadow) };
}

// The distance from the center of a cell to its farthest corner, from the corners of its outline
// around its center.
function reachOf(outline: readonly ScreenPoint[]): number {
  return Math.max(...outline.map(({ x, y }) => Math.hypot(x, y)));
}

// The stone platform under a board of any figure, as the board of the team prototype (#678):
// a soft shadow, the thickness of the platform in the dark stone and its top face in the light
// stone. Each layer is the outline of every cell, grown about its center, so the platform follows
// the shape of the board. It draws behind the cells, in the frame of the board, and reaches past
// that frame by its room. It is decoration: it takes no touch and no screen reader focus.
// Source: AI (Claude Code) drew it after `board({ base: true })` of the prototype design system.
// No code of the prototype carried over (docs/ai-usage-log.md, row of 2026-12-05, #678).
export function StonePlatform<TCoord>({
  layout,
  coords,
}: {
  readonly layout: BoardLayout<TCoord>;
  readonly coords: readonly TCoord[];
}) {
  const [first] = coords;
  if (first === undefined) return null;
  const { grow, thick, shadow } = measuresOf(reachOf(layout.outlineOf(first)), layout.cellSize());
  const room = platformRoom(layout, first);
  const { origin, width, height } = frameOf(layout, coords);
  const outlines = coords.map((at) => {
    const center = layout.centerOf(at);
    return layout.outlineOf(at).map(({ x, y }) => ({
      x: center.x + x * grow - origin.x + room.side,
      y: center.y + y * grow - origin.y + room.side,
    }));
  });
  const points = (outline: readonly ScreenPoint[], drop: number) =>
    outline.map(({ x, y }) => `${x},${y + drop}`).join(' ');
  const layer = (drop: number, fill: string) =>
    outlines.map((outline, index) => (
      <Polygon key={index} points={points(outline, drop)} fill={fill} strokeLinejoin="round" />
    ));
  return (
    <Svg
      testID="stone-platform"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      width={width + 2 * room.side}
      height={height + room.side + room.below}
      style={[styles.platform, { left: -room.side, top: -room.side }]}
    >
      <G opacity={0.16}>{layer(shadow, palette.ink)}</G>
      {layer(thick, palette.stoneSide)}
      {layer(0, palette.stoneTop)}
    </Svg>
  );
}

const styles = StyleSheet.create({
  platform: {
    position: 'absolute',
  },
});
