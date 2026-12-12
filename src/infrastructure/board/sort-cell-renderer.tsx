import type { ReactNode } from 'react';

import type { SortCellView } from '../../adapters/sort-state-mapper';
import { palette, pieceColors } from '../ui/theme';
import type { CellShape } from '../../adapters/board/board-layout';
import type { CellRenderer } from './cell-renderer';
import { CellOutline, reachOf, type OutlineLayer } from './cell-outline';
import { SpaceCellRenderer } from './space-cell-renderer';

const TILE_SCALE = 0.64;

// The piece color of each color of the Sort stacks.
const SORT_COLORS = new Map<string, string>([
  ['red', pieceColors.red],
  ['green', pieceColors.green],
  ['blue', pieceColors.blue],
  ['yellow', pieceColors.yellow],
]);

// The piece colors in their order, for a color with no entry.
const PIECE_COLORS = Object.values(pieceColors);

// The cell renderer of Hexa Sort (#176). A free space is the slot of `SpaceCellRenderer`, and a
// filled space is its stack of tiles.
export class SortCellRenderer implements CellRenderer<SortCellView> {
  private readonly spaces = new SpaceCellRenderer();

  // The color of the top tile of the stack, for the pieces of a cleared stack (#294).
  colorOf(cell: SortCellView): string | undefined {
    const top = cell.colors.at(-1);
    return top === undefined ? undefined : sortColor(top);
  }

  // The top tile of a run that travels leaves from the top of its stack and lands where the top of
  // the receiving stack stands with the run on it (#857).
  restsOf(run: SortCellView, giver: SortCellView, receiver: SortCellView, shape: CellShape) {
    const top = (tiles: number) => (-(tiles - 1) / 2) * tileStep(tiles, shape);
    const [own, under] = [run.colors.length, receiver.colors.length];
    return [top(giver.colors.length) - top(own), top(under + own) - top(own)] as const;
  }

  render(cell: SortCellView, shape: CellShape): ReactNode {
    return cell.colors.length === 0 ? (
      this.spaces.render({ occupied: false }, shape)
    ) : (
      <StackStone colors={cell.colors} shape={shape} testID="space-occupied" />
    );
  }
}

// The height of one tile in a stack of `tiles` tiles, at least one. A tall stack has lower steps.
function tileStep(tiles: number, shape: CellShape): number {
  // Bound the stack by the nearer edge. A triangle does not center its outline vertically.
  const edge = Math.min(shape.center.y, shape.height - shape.center.y);
  const room = Math.max(0, edge * (1 - TILE_SCALE));
  return Math.min(shape.inner * 0.15, (2 * room) / tiles);
}

// The board and the stacks of the tray share the same drawing (#353). The top tile draws last.
// Since #678 the stacks are the one piece of the team prototype with a side: each tile has a side
// in its color under a shade, and only the top tile has the sheen, so a reader reads the top color.
export function StackStone({
  colors,
  shape,
  testID,
}: {
  readonly colors: readonly string[];
  readonly shape: CellShape;
  readonly testID?: string;
}) {
  const gaps = Math.max(0, colors.length - 1);
  const step = tileStep(gaps + 1, shape);
  const side = Math.max(1.5, step * 0.8);
  const reach = reachOf(shape) * TILE_SCALE;
  const layers = colors.flatMap((color, index): OutlineLayer[] => {
    const drop = (gaps / 2 - index) * step;
    const fill = sortColor(color);
    const tile: OutlineLayer[] = [
      { scale: TILE_SCALE, fill, drop: drop + side },
      { scale: TILE_SCALE, fill: palette.shade, drop: drop + side },
      { scale: TILE_SCALE, fill, drop },
    ];
    if (index < colors.length - 1) return tile;
    return [
      ...tile,
      {
        scale: TILE_SCALE * 0.66,
        scaleY: TILE_SCALE * 0.5,
        fill: palette.sheen,
        drop: drop - reach * 0.2,
      },
    ];
  });
  return <CellOutline shape={shape} layers={layers} testID={testID} />;
}

// The piece color of the Sort color `color`. A color with no entry takes one by its text.
function sortColor(color: string): string {
  const sum = [...color].reduce((total, char) => total + (char.codePointAt(0) ?? 0), 0);
  return SORT_COLORS.get(color) ?? PIECE_COLORS[sum % PIECE_COLORS.length];
}
