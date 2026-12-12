import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import type { CellShape } from '../../adapters/board/board-layout';
import { palette } from '../ui/theme';
import { CellOutline } from './cell-outline';
import { PIECE_SCALE } from './space-cell-renderer';

// The drawings of the preview of a drag over the board (#825). Each one reads only the outline that
// the layout gives, so it fits every figure.

// The part is a little faint where it would land, so it does not look placed. It fades more over
// spaces that refuse it, so the piece or the slot under it still shows.
const LANDING_OPACITY = 0.8;
const REJECTED_OPACITY = 0.55;
// The width of the ring around a space of the preview, in points.
const RING = 3;
// The shares of the outline that the ring and the stone of a cleared space take.
const CLEARED_SCALE = 0.72;
const MARK_SCALE = 0.36;

// One space where the dragged part would land: `children`, the drawing of the part on the space, in
// a ring. The ring of a place that the rules accept is green. A place that they refuse has a red
// ring, its part fades, and a cross stands on it, so the color is not the only sign.
export function LandingStone({
  fits,
  shape,
  children,
}: {
  readonly fits: boolean;
  readonly shape: CellShape;
  readonly children: ReactNode;
}) {
  // The dark green and the dark red of the palette show around a green or a red piece too.
  const color = fits ? palette.grassShade : palette.ribbonDeep;
  return (
    <>
      <View style={[styles.fill, fits ? styles.landing : styles.rejected]}>{children}</View>
      <CellOutline
        shape={shape}
        layers={[{ scale: PIECE_SCALE, fill: 'none', stroke: color, strokeWidth: RING }]}
      >
        {fits ? null : (
          <>
            <View style={[styles.bar, styles.rising]} />
            <View style={[styles.bar, styles.falling]} />
          </>
        )}
      </CellOutline>
    </>
  );
}

// One space of a line that the move would clear: a sun ring inside the space, and a small white stone
// in its middle. The ring leaves the green ring of a landing space around it, and the stone tells
// a line by its shape, not only by a color.
export function ClearedMark({ shape }: { readonly shape: CellShape }) {
  return (
    <CellOutline
      shape={shape}
      layers={[
        { scale: CLEARED_SCALE, fill: palette.sheen, stroke: palette.sunDeep, strokeWidth: RING },
        { scale: MARK_SCALE, fill: palette.white, stroke: palette.sunDeep, strokeWidth: 1 },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  fill: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  landing: {
    opacity: LANDING_OPACITY,
  },
  rejected: {
    opacity: REJECTED_OPACITY,
  },
  bar: {
    position: 'absolute',
    width: '56%',
    height: RING,
    borderRadius: RING,
    backgroundColor: palette.ribbonDeep,
  },
  rising: {
    transform: [{ rotate: '45deg' }],
  },
  falling: {
    transform: [{ rotate: '-45deg' }],
  },
});
