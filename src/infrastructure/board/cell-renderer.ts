import type { ReactNode } from 'react';

import type { CellShape } from '../../adapters/board/board-layout';

// Strategy (D3, classes.md decision 14, issues #165 and #296): draws one cell of a variant.
// `BoardView` places each cell and hands the cell and its shape to the renderer of the variant.
// The renderer draws in the touch box of the cell, the square around its inner circle,
// and it draws the outline that the shape gives over that box. The outline takes no press.
// The layout of the figure gives that outline, so one renderer serves every figure.
// `TCellView` is the data of one cell for the screen. The game registry of the
// composition root chooses the renderer of each game (S3-07 in #151).
// `FitCellRenderer` (#175) and `MergeCellRenderer` (#177) are the renderers of their variants.
// Since #294 a renderer may give `colorOf()`, the color of the stone of a cell, so the pieces of a
// cleared space jump in that color. A free space and a renderer with no clear give none.
// Since #825 a renderer may give `follows()`: whether the drawing of a cell follows the finger
// during a swipe of the whole board. A free space stays in its place, and so does every cell of a
// game with no swipe.
// Since #857 a renderer whose stacks give a part to another stack gives `restsOf()`: how far below the
// center of a cell the drawing of `part` alone must stand to lie on top of `giver`, which still
// holds it, and then on top of `receiver`, which takes it.
export interface CellRenderer<TCellView> {
  render(cell: TCellView, shape: CellShape): ReactNode;
  colorOf?(cell: TCellView): string | undefined;
  follows?(cell: TCellView): boolean;
  restsOf?(
    part: TCellView,
    giver: TCellView,
    receiver: TCellView,
    shape: CellShape,
  ): readonly [number, number];
}
