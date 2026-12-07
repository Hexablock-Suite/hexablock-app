import type { LinesCellView } from '../../adapters/lines-state-mapper';
import { pieceColors } from '../ui/theme';
import type { CellShape } from '../../adapters/board/board-layout';
import type { CellRenderer } from './cell-renderer';
import { CellOutline, pieceLayers } from './cell-outline';
import { PIECE_SCALE, SpaceCellRenderer } from './space-cell-renderer';

// The piece color of each color of the Lines pieces. A color with no entry takes orange.
const COLORS = new Map<string, string>([
  ['red', pieceColors.red],
  ['blue', pieceColors.blue],
  ['green', pieceColors.green],
  ['yellow', pieceColors.yellow],
]);

// The cell renderer of Hexa Lines (#174). A free space is the slot of `SpaceCellRenderer`, and a
// filled space is a flat piece in the color of its piece, with its sheen and its contact shade (#678).
export class LinesCellRenderer implements CellRenderer<LinesCellView> {
  private readonly spaces = new SpaceCellRenderer();

  // The color of the piece on the space, for the pieces of a cleared line (#294).
  colorOf(cell: LinesCellView): string | undefined {
    return cell.color === undefined ? undefined : (COLORS.get(cell.color) ?? pieceColors.orange);
  }

  render(cell: LinesCellView, shape: CellShape) {
    return cell.color === undefined ? (
      this.spaces.render({ occupied: false }, shape)
    ) : (
      <LinesStone color={cell.color} shape={shape} testID="space-occupied" />
    );
  }
}

// One space of a Lines piece in the outline of `shape`: on the board and in the tray.
export function LinesStone({
  color,
  shape,
  testID,
}: {
  readonly color: string;
  readonly shape: CellShape;
  readonly testID?: string;
}) {
  return (
    <CellOutline
      shape={shape}
      testID={testID}
      layers={pieceLayers(shape, PIECE_SCALE, COLORS.get(color) ?? pieceColors.orange)}
    />
  );
}
