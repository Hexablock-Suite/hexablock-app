import type { ReactNode } from 'react';

import type { SpaceView } from '../../adapters/space-view';
import { palette } from '../ui/theme';
import type { CellShape } from '../../adapters/board/board-layout';
import type { CellRenderer } from './cell-renderer';
import { CellOutline, pieceLayers, slotLayers } from './cell-outline';

// The share of the outline of the cell that a piece takes. The rest is the stone between two spaces.
export const PIECE_SCALE = 0.9;

// The cell renderer of a free or an occupied space (D3, classes.md decision 14, issues #170 and #296).
// It draws the outline of the cell that the layout of the figure gives, so it fits every figure.
// Since #678 it draws the board of the team prototype: a free space is a slot sunk into the stone
// platform, and an occupied space is a flat sun-yellow piece with a sheen on top and a contact
// shade below. The depth and the sheen tell the two apart, not only the color. The game registry
// gives it to no game: the cell renderer of each variant holds one and draws a free space with it.
// The board carries the accessible name, so the screen reader skips each space.
export class SpaceCellRenderer implements CellRenderer<SpaceView> {
  render(cell: SpaceView, shape: CellShape): ReactNode {
    return (
      <CellOutline
        testID={cell.occupied ? 'space-occupied' : 'space-free'}
        shape={shape}
        layers={cell.occupied ? pieceLayers(shape, PIECE_SCALE, palette.sun) : slotLayers(shape)}
      />
    );
  }
}
