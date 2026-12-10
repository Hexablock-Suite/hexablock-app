import type { BoardId } from './board-id';
import type { BoardShape } from '../geometry/board-shape';
import type { Cloneable } from '../cloneable';
import type { CoordKey } from '../geometry/coord-key';
import { CoordKeyMap } from '../geometry/coord-key-map';
import type { GridAxis, GridTopology } from '../geometry/grid-topology';
import type { Piece } from './piece';
import type { Radius } from '../geometry/radius';
import type { Turns } from '../geometry/turns';

// A space of the board: the place that a player sees as free or as occupied.
// It has identity (classes.md decision 39). The key of its coordinate is its identity.
// That key never changes. The state is the cell that occupies the space, or none when free.
// A cell is a value. The copy of a space shares the cell object with the original space.
// `TCell` can include `undefined`. So the state holds the cell in an object:
// a free space has no object, and a space with an `undefined` cell has one.
export class BoardSpace<TCell, TCoord> implements Cloneable<BoardSpace<TCell, TCoord>> {
  private constructor(
    private readonly identity: CoordKey,
    private readonly at: TCoord,
    private occupant: { readonly cell: TCell } | undefined,
  ) {}

  // A new space is free. The topology gives the identity of the coordinate.
  static free<TCell, TCoord>(
    at: TCoord,
    topology: { key(c: TCoord): CoordKey },
  ): BoardSpace<TCell, TCoord> {
    return new BoardSpace<TCell, TCoord>(topology.key(at), at, undefined);
  }

  // Two spaces with one identity are the same space. Their states and their objects do not count.
  equals(other: BoardSpace<TCell, TCoord>): boolean {
    return this.identity.equals(other.identity);
  }

  // A free space becomes occupied. An occupied space takes the new cell.
  occupy(cell: TCell): void {
    this.occupant = { cell };
  }

  // An occupied space becomes free. A free space throws a RangeError and stays free.
  // The error carries the key of the space as its `cause`, and the edge delivers its text.
  vacate(): void {
    if (this.occupant === undefined) {
      throw new RangeError('The space is already free.', { cause: this.identity });
    }
    this.occupant = undefined;
  }

  // The cell that occupies this space, with its coordinate, as a new pair, or none when free.
  // A caller cannot change the space through the pair.
  occupiedCell(): [TCoord, TCell] | undefined {
    return this.occupant === undefined ? undefined : [this.at, this.occupant.cell];
  }

  // The copy has the same identity and its own state.
  clone(): BoardSpace<TCell, TCoord> {
    return new BoardSpace<TCell, TCoord>(this.identity, this.at, this.occupant);
  }
}

// The read-only side of a board. The photo of a state holds its board through this type
// (classes.md decision 34), so a reader of the photo can ask the board questions and cannot
// change it. The photo holds a copy, so a change through a cast never reaches the state.
// It has no `clone()`: a copy would be a `Board` with the same `BoardId`, a part of the state,
// with `occupy()`, `vacate()` and `restore()`. Only a state copies its own board (issue #234).
// It shows no field (classes.md decision 49): a reader asks the board for the occupant of
// a coordinate, the occupied cells, the free spaces, its coordinates, its axes, the key of
// a coordinate, its full turn and a piece that it turns or moves.
export interface ReadonlyBoard<TCell, TCoord, TAxis extends GridAxis = GridAxis> {
  equals(other: ReadonlyBoard<TCell, TCoord, TAxis>): boolean;
  contains(c: TCoord): boolean;
  occupantAt(at: TCoord): TCell | undefined;
  occupiedCells(): [TCoord, TCell][];
  freeSpaces(): TCoord[];
  coordinates(): TCoord[];
  isFull(): boolean;
  key(c: TCoord): CoordKey;
  axes(): TAxis[];
  fullTurn(): Turns;
  turned(piece: Piece<TCell, TCoord>, turns: Turns): Piece<TCell, TCoord>;
  moved(piece: Piece<TCell, TCoord>, offset: TCoord): Piece<TCell, TCoord>;
  candidatePlacementOffsets(anchor: TCoord): Iterable<TCoord>;
  line(axis: TAxis, through: TCoord): Iterable<TCoord>;
  ring(center: TCoord, radius: Radius): Iterable<TCoord>;
  neighborhood(c: TCoord): Iterable<TCoord>;
}

// The generic board: the `HexBoard<TCell>` of statement §3.1 with a generic coordinate.
// Iterator: `line()`, `ring()` and `neighborhood()` walk the board lazily.
// No game of `src/` walks a ring today. `ring()` stays for the Iterator pattern of statement §3.3,
// which names axes, rings and neighborhood (classes.md decision 33).
// Prototype: `clone()` takes the snapshot for undo (classes.md decision 7).
// Only the state that owns the board calls it, because `ReadonlyBoard` has no `clone()`.
// The board asks its topology for every coordinate (classes.md decision 16).
// Each written coordinate has one `BoardSpace`. The board gives no caller a space.
// A cell is a value. The board copies the references to the cells, never the cells.
// So `clone()` copies each space and shares the cell objects with the original board.
// A caller must not change a cell object. To change a cell, a new cell occupies the coordinate.
// The board is a part of the state (classes.md decision 7). Its `BoardId` is its identity.
// The id never changes, and `equals()` compares two boards by it. The cells do not count.
// The id is local: `GameFactory` builds it from the `MatchId` of the game (decision 52).
// `clone()` keeps it: the copy is the same board at an earlier moment.
// The board changes in place, and only through two business intentions: `occupy()` and `vacate()`.
// `restore()` takes back the cells of an earlier copy of the same board, for the undo.
// A space exists from its first write. So `occupiedCells()` lists the cells in first-write order.
// A vacated space is free. When a cell occupies it again, that write counts as a first write.
// So `occupiedCells()` gives the same order as a board built again from the cells that stay.
// Each coordinate of the shape has its own topology key. Two equal keys are an error.
// A key compares by value, not by reference, so the board keys its spaces in a `CoordKeyMap`, which compares
// two keys with `equals()` (issue #246). An error carries the key as its `cause`.
// The initial content is checked like `occupy()`: each entry lies inside the shape,
// and its key is the topology key of its coordinate. The board keeps no pair of a caller.
// `TAxis` is the axis class of the topology (classes.md decision 45). It defaults to `GridAxis`,
// so `Board<TCell, TCoord>` is a board with any axis. The board reads no direction,
// so it takes a topology with any direction.
// The shape and the topology are private (classes.md decision 49). A reader asks the board:
// `occupantAt()` and `occupiedCells()` answer for the cells, `freeSpaces()` answers for
// the spaces that no cell occupies, `coordinates()` and `isFull()` answer for the shape, and `key()`, `axes()`, `fullTurn()`, `turned()` and `moved()` answer
// with the topology. No reader holds the topology of a board.
export class Board<TCell, TCoord, TAxis extends GridAxis = GridAxis>
  implements ReadonlyBoard<TCell, TCoord, TAxis>, Cloneable<Board<TCell, TCoord, TAxis>>
{
  private readonly inside: CoordKeyMap<TCoord>;
  private readonly content: CoordKeyMap<BoardSpace<TCell, TCoord>>;

  constructor(
    private readonly identity: BoardId,
    private readonly shape: BoardShape<TCoord>,
    private readonly topology: GridTopology<TCoord, TAxis>,
    content: ReadonlyMap<CoordKey, [TCoord, TCell]> = new Map(),
  ) {
    this.inside = new CoordKeyMap();
    for (const c of shape.coordinates()) {
      const key = topology.key(c);
      if (this.inside.has(key)) {
        throw new RangeError('Two coordinates of the shape have the same key.');
      }
      this.inside.set(key, c);
    }
    this.content = new CoordKeyMap();
    for (const [key, [c, cell]] of content) {
      const expected = topology.key(c);
      if (!key.equals(expected)) {
        throw new RangeError('The key does not match the key of its coordinate.', {
          cause: { key, expected },
        });
      }
      if (!this.inside.has(expected)) {
        throw new RangeError('The coordinate is outside the board.', { cause: expected });
      }
      this.occupySpace(expected, c, cell);
    }
  }

  // Two boards with one id are the same board. Their cells and their objects do not count.
  equals(other: ReadonlyBoard<TCell, TCoord, TAxis>): boolean {
    return other instanceof Board && this.identity.equals(other.identity);
  }

  contains(c: TCoord): boolean {
    return this.inside.has(this.topology.key(c));
  }

  // The cell that occupies `at`, or `undefined` when `at` is free or outside the board.
  occupantAt(at: TCoord): TCell | undefined {
    return this.content.find(this.topology.key(at))?.occupiedCell()?.[1];
  }

  // The cell occupies the coordinate, free or occupied. A coordinate outside the shape
  // throws a RangeError and leaves the board unchanged.
  occupy(c: TCoord, cell: TCell): void {
    this.occupySpace(this.insideKey(c), c, cell);
  }

  // The coordinate becomes free. A coordinate outside the shape, or a free coordinate,
  // throws a RangeError and leaves the board unchanged.
  vacate(c: TCoord): void {
    const key = this.insideKey(c);
    const space = this.content.find(key);
    if (space?.occupiedCell() === undefined) {
      throw new RangeError('The coordinate is already free.', { cause: key });
    }
    space.vacate();
  }

  // Takes back the cells of `earlier`, an earlier copy of this board, in their order.
  // Every space becomes free, and then each cell of `earlier` occupies its coordinate again.
  // So `occupiedCells()` gives the cells of `earlier` in the same order.
  // A copy of another board, or a cell outside the shape, throws a RangeError before any change.
  restore(earlier: ReadonlyBoard<TCell, TCoord, TAxis>): void {
    if (!this.equals(earlier)) {
      throw new RangeError('A board takes back only the cells of its own copy.');
    }
    const cells = earlier.occupiedCells();
    const keys = cells.map(([c]) => this.insideKey(c));
    for (const space of this.content.values()) {
      if (space.occupiedCell() !== undefined) space.vacate();
    }
    cells.forEach(([c, cell], i) => this.occupySpace(keys[i] as CoordKey, c, cell));
  }

  // The cells that occupy the board, each with its coordinate, as new pairs.
  // A caller cannot change the board through them.
  occupiedCells(): [TCoord, TCell][] {
    return [...this.content.values()].flatMap((space) => {
      const occupied = space.occupiedCell();
      return occupied === undefined ? [] : [occupied];
    });
  }

  // The coordinate of each free space of the board, in the order of its shape (issue #170).
  // A space that a cell occupies is not free, whatever the cell is: also an `undefined` cell.
  // So `freeSpaces()` and `occupiedCells()` name each coordinate of the shape once.
  // Each call gives a new list, so a caller cannot change the board through it.
  freeSpaces(): TCoord[] {
    return this.shape
      .coordinates()
      .filter((c) => this.content.find(this.topology.key(c))?.occupiedCell() === undefined);
  }

  // Every coordinate of the board, free or occupied, in the order of its shape.
  // Each call gives a new list, so a caller cannot change the board through it.
  coordinates(): TCoord[] {
    return this.shape.coordinates();
  }

  // True when a cell occupies every coordinate of the board.
  isFull(): boolean {
    return this.occupiedCells().length === this.inside.values().length;
  }

  // The key of a coordinate on this board, as the topology gives it.
  // It also names a coordinate outside the board, for the error that refuses it.
  key(c: TCoord): CoordKey {
    return this.topology.key(c);
  }

  // The axes of the lines of this board, as the topology gives them.
  axes(): TAxis[] {
    return this.topology.axes();
  }

  // One full turn of a piece on this board: the rotation steps that bring it back.
  fullTurn(): Turns {
    return this.topology.fullTurn();
  }

  // The piece, turned by `turns` around its own origin. The piece and the board do not change.
  turned(piece: Piece<TCell, TCoord>, turns: Turns): Piece<TCell, TCoord> {
    return piece.rotated(turns, this.topology);
  }

  // The piece, moved by `offset`. The piece and the board do not change.
  // The board does not cut the piece: a cell of the moved piece can lie outside the board.
  moved(piece: Piece<TCell, TCoord>, offset: TCoord): Piece<TCell, TCoord> {
    return piece.translated(offset, this.topology);
  }

  // Aligns one cell of a piece with each free space it can reach by translation.
  // A caller still checks whether the rest of the piece fits.
  *candidatePlacementOffsets(anchor: TCoord): Iterable<TCoord> {
    for (const at of this.coordinates()) {
      // Check the space, not its value: an undefined cell still occupies it.
      if (this.content.find(this.topology.key(at))?.occupiedCell() !== undefined) continue;
      const offset = this.topology.translationOffset(anchor, at);
      if (offset !== undefined) yield offset;
    }
  }

  // A line through a coordinate outside the shape is empty.
  *line(axis: TAxis, through: TCoord): Iterable<TCoord> {
    if (!this.contains(through)) return;
    yield* this.topology.line(axis, through, (c) => this.contains(c));
  }

  *ring(center: TCoord, radius: Radius): Iterable<TCoord> {
    for (const c of this.topology.ring(center, radius)) {
      if (this.contains(c)) yield c;
    }
  }

  *neighborhood(c: TCoord): Iterable<TCoord> {
    for (const n of this.topology.neighbors(c)) {
      if (this.contains(n)) yield n;
    }
  }

  clone(): Board<TCell, TCoord, TAxis> {
    const copy = new Board<TCell, TCoord, TAxis>(this.identity, this.shape, this.topology);
    for (const [key, space] of this.content.entries()) copy.content.set(key, space.clone());
    return copy;
  }

  // The key of a coordinate inside the shape. Any other coordinate throws a RangeError.
  private insideKey(c: TCoord): CoordKey {
    const key = this.topology.key(c);
    if (!this.inside.has(key)) {
      throw new RangeError('The coordinate is outside the board.', { cause: key });
    }
    return key;
  }

  // `CoordKeyMap.set` keeps the place of a key that exists. So the first write fixes the order.
  // A free space leaves the map before it takes the cell, so it goes to the end of the order.
  private occupySpace(key: CoordKey, c: TCoord, cell: TCell): void {
    const space = this.content.find(key) ?? BoardSpace.free<TCell, TCoord>(c, this.topology);
    if (space.occupiedCell() === undefined) this.content.delete(key);
    space.occupy(cell);
    this.content.set(key, space);
  }
}
