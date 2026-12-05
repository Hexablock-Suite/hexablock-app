import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';

import type { CellShape } from '../../adapters/board/board-layout';
import { palette } from '../ui/theme';

// One layer of the drawing of a cell: the outline of the cell, made smaller toward the center
// of the cell by `scale`, and by `scaleY` in height when it has one, and moved `drop` points down,
// with its fill and its line.
export interface OutlineLayer {
  readonly scale: number;
  readonly scaleY?: number;
  readonly fill: string;
  readonly stroke?: string;
  readonly strokeWidth?: number;
  readonly drop?: number;
}

// The points of the outline of `shape` for one layer, as the text of an SVG polygon.
function pointsOf(shape: CellShape, { scale, scaleY = scale, drop = 0 }: OutlineLayer): string {
  const { center } = shape;
  return shape.corners
    .map(({ x, y }) => {
      const px = center.x + (x - center.x) * scale;
      const py = center.y + (y - center.y) * scaleY + drop;
      return `${px},${py}`;
    })
    .join(' ');
}

// The distance from the center of `shape` to its farthest corner.
export function reachOf(shape: CellShape): number {
  const { center } = shape;
  return Math.max(...shape.corners.map(({ x, y }) => Math.hypot(x - center.x, y - center.y)));
}

// The share of the outline of a cell that a sunken slot of the stone platform takes (#678).
const SLOT_SCALE = 0.9;

// A free space on the stone platform of the board, as in the team prototype (#678): a slot sunk
// into the stone, with its rim in the dark stone of the side of the platform and its floor a bit
// lower and lighter. It reads only the outline, so it fits every figure.
export function slotLayers(shape: CellShape): readonly OutlineLayer[] {
  return [
    { scale: SLOT_SCALE, fill: palette.stoneSide },
    { scale: SLOT_SCALE * 0.93, fill: palette.stoneSlot, drop: reachOf(shape) * 0.08 },
  ];
}

// A flat piece of the color `color`, `scale` of the outline of the cell, as the pieces of the
// team prototype (#678): a contact shade below it, its face in one color, and a second light zone,
// the sheen, on the top half of the face. The shade and the sheen give it volume, and it keeps
// no side, so it stays flat. It reads only the outline, so it fits every figure.
export function pieceLayers(
  shape: CellShape,
  scale: number,
  color: string,
): readonly OutlineLayer[] {
  const reach = reachOf(shape) * scale;
  return [
    { scale, fill: palette.shade, drop: reach * 0.16 },
    { scale, fill: color },
    { scale: scale * 0.66, scaleY: scale * 0.5, fill: palette.sheen, drop: -reach * 0.2 },
  ];
}

// Draws the outline of a cell in its box (issue #296). The layout of the figure gives
// the outline, so this drawing serves every figure: a hexagon, a square or a triangle.
// It draws each layer in its order, so a later layer covers an earlier one.
// It puts `children`, such as the number of a tile, on the circle inside the cell.
// It sits in the touch box of the cell, the square around the inner circle, and it reaches past
// that box to the whole outline. It takes no press, so a press outside the touch box reaches
// no space, and a press inside it reaches the box of `BoardView`.
// The board carries the accessible name, so the screen reader skips the cell.
export function CellOutline({
  shape,
  layers,
  testID,
  children,
}: {
  readonly shape: CellShape;
  readonly layers: readonly OutlineLayer[];
  readonly testID?: string;
  readonly children?: ReactNode;
}) {
  const { width, height, center, inner } = shape;
  return (
    <View
      testID={testID}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[
        styles.drawing,
        { left: inner / 2 - center.x, top: inner / 2 - center.y, width, height },
      ]}
    >
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        {layers.map((layer, index) => (
          <Polygon
            key={index}
            points={pointsOf(shape, layer)}
            fill={layer.fill}
            stroke={layer.stroke}
            strokeWidth={layer.strokeWidth}
            strokeLinejoin="round"
          />
        ))}
      </Svg>
      <View
        pointerEvents="none"
        style={[
          styles.mark,
          { left: center.x - inner / 2, top: center.y - inner / 2, width: inner, height: inner },
        ]}
      >
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  drawing: {
    position: 'absolute',
    overflow: 'visible',
  },
  mark: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
