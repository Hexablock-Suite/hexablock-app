import type { Board, ReadonlyBoard } from '../../engine/board/board';
import { BoardSnapshot, checkOwnSnapshot, type BoardState } from '../../engine/board/board-state';
import { CoordKeyMap } from '../../engine/geometry/coord-key-map';
import type { GameEvent } from '../../engine/events/game-events';
import type { GameId } from '../../shared/game-id';
import type { GameStateId } from '../../engine/board/game-state-id';
import type { GridAxis } from '../../engine/geometry/grid-topology';
import type { MatchId } from '../../engine/match-id';
import { Score } from '../../shared/score';
import type { IPieceSource } from '../../engine/random/piece-source';
import type { IMergeable } from './mergeable';
import type { NewTile } from './new-tile';
import type { Slide } from './slide';
import { SlideRecord } from './slide-record';
import { TileMerged } from './tile-merged';
import type { TileMove } from './tiles-slid';

// The receiver of the data of a `MergeView`. An adapter of the edge implements it,
// for example the state mapper of the Merge screen. No code of `src/domain/` or
// `src/application/` calls `deliverTo()` (rule R-no-delivery-call).
export interface MergeViewReceiver {
  receive(targetReached: boolean): void;
}

// The data that the Merge screen draws: whether the target tile exists.
// The field is private (issue #245), and `deliverTo()` gives it to an adapter of the edge.
export class MergeView {
  constructor(private readonly targetReached: boolean) {
    Object.freeze(this);
  }

  // Gives whether the target tile exists to `receiver`. It returns nothing.
  deliverTo(receiver: MergeViewReceiver): void {
    receiver.receive(this.targetReached);
  }
}

// The photo of a Merge state (classes.md decision 34): the board of its topology, the score,
// whether the target exists, the tiles of the last merges and the tile source
// at its position. The source is a value (classes.md decision 51), so the photo shares it
// with the state, and a reader that draws from it changes nothing.
// `view()` gives whether the target exists for the screen.
// Every field is private (issue #245). The rules ask `boardCopy()`, the scoring asks
// `mergedTiles()`, `GameEngine` asks `eventsOfLastMove()` (issue #361), and
// `MergeState.restore()` asks every query. The photo keeps a frozen list
// of the merged tiles, and it is frozen itself. The record of the last slide comes last and is
// optional (#293), so a photo that a test builds without it keeps working.
export class MergeSnapshot<
  TCell extends IMergeable<TCell>,
  TCoord,
  TAxis extends GridAxis,
> extends BoardSnapshot<TCell, TCoord, TAxis> {
  private readonly merged: readonly TCell[];

  constructor(
    stateId: GameStateId,
    matchId: MatchId,
    board: ReadonlyBoard<TCell, TCoord, TAxis>,
    score: Score,
    private readonly targetReached: boolean,
    merged: readonly TCell[],
    private readonly tiles: IPieceSource<NewTile<TCell>>,
    private readonly shown: MergeView,
    private readonly slid?: SlideRecord<TCell, TCoord>,
  ) {
    super(stateId, matchId, board, score);
    this.merged = Object.freeze([...merged]);
    Object.freeze(this);
  }

  // True when a merge of the game has made the target tile. It stays true (A3).
  hasReachedTarget(): boolean {
    return this.targetReached;
  }

  // The tiles that the last move made, one per merge.
  mergedTiles(): readonly TCell[] {
    return this.merged;
  }

  // The source of the new tiles at its position. Only `MergeState.restore()` needs it.
  tileSource(): IPieceSource<NewTile<TCell>> {
    return this.tiles;
  }

  // The record of the last slide. Only `MergeState.restore()` needs it.
  lastSlide(): SlideRecord<TCell, TCoord> | undefined {
    return this.slid;
  }

  // The events of the last slide, in the order in which they happened (#293): one `TilesSlid`
  // event with the moves of the tiles, one `TileMerged` event for each tile that the slide made,
  // in the order of the merges (issue #361), and one `TileAdded` event for the new tile, when the
  // slide left an empty cell for it. A photo with no slide gives only its `TileMerged` events.
  eventsOfLastMove(game: GameId, match: MatchId): readonly GameEvent[] {
    const merged = this.merged.map((tile) => new TileMerged(game, match, tile));
    if (this.slid === undefined) return merged;
    return [
      this.slid.slideEvent(game, match),
      ...merged,
      ...this.slid.addedTileEvents(game, match),
    ];
  }

  view(): MergeView {
    return this.shown;
  }
}

// The state of one Hexa Merge game. It narrows `board` to the board of its topology.
// It is a part of `GameEngine` with its own identity (classes.md decisions 7 and 26).
// Its identity is its own `GameStateId`, and `equals()` compares only that identity.
// It also keeps the `MatchId` of its game, and `belongsTo()` reads it.
// It changes only through its own methods. The state keeps its object, so `addNewTile()`,
// `slide()`, `addPoints()` and `restore()` change it in place. The rules decide when to call
// each method. The scoring, the rules and the use cases ask the photo of `snapshot()`.
// A refused input throws a RangeError and leaves the whole state as it was.
// `tiles` is the source of the new tiles. It lives in the state (classes.md decision 31),
// and it is a value (classes.md decision 51): a draw replaces it with the next source.
// So `clone()` shares it, and the rollback of `GameEngine.tryPlay()` covers each draw.
// `target` is the tile that the player tries to make. The state keeps it, as `SortState` keeps
// its goal (issue #426): the state decides when the target is reached. The target never changes,
// so `clone()` copies it, and `restore()` keeps it.
// `targetReached` turns true when a merge makes the target tile, and it stays true:
// the target is an event, not the end of the game (A3).
// `merged` holds the tiles that the last move made, one per merge. The gain of the move
// is the sum of their values (§1.4), because a merge does not change the board total.
// The Merge scoring (issue #97) reads it.
// `slid` records the moves, the merge cells and the new tile of the last slide, so the photo gives
// the events of the slide (#293). Before the first slide it is `undefined`.
// A cell is a value, so `clone()` shares the cell objects and copies the list.
// The bound `IMergeable` lets the state merge two tiles (§3.1, decision 8).
// The score is a `Score`, which checks its own value.
export class MergeState<
  TCell extends IMergeable<TCell>,
  TCoord,
  TAxis extends GridAxis,
> implements BoardState<TCell, TCoord> {
  constructor(
    private readonly stateId: GameStateId,
    private readonly matchId: MatchId,
    private readonly board: Board<TCell, TCoord, TAxis>,
    private tiles: IPieceSource<NewTile<TCell>>,
    private readonly target: TCell,
    private targetReached = false,
    private merged: readonly TCell[] = [],
    private score: Score = Score.of(0),
    private slid: SlideRecord<TCell, TCoord> | undefined = undefined,
  ) {}

  // Puts the next tile of the source on an empty cell that the same draw picks.
  // The draw is a `NewTile`: it picks the cell among the empty cells, in the order of the board shape.
  // A board with no empty cell, or a source that has ended, gets no new tile.
  // The rules call it after each slide, and `MergeFactory` calls it for the first tiles.
  // The record of the last slide keeps the cell and the tile for its `TileAdded` event (#293).
  // The first tiles of a game come before any slide, so no record keeps them.
  addNewTile(): void {
    const empty = this.board.coordinates().filter((c) => this.board.occupantAt(c) === undefined);
    if (empty.length === 0 || !this.tiles.hasNext()) return;
    const piece = this.tiles.nextPiece();
    const [at, tile] = piece.appearsOn(empty);
    this.board.occupy(at, tile);
    this.tiles = this.tiles.afterDraw();
    this.slid = this.slid?.withAddedTile(at, tile);
  }

  // True when the slide changes at least one cell of the board.
  canSlide(slide: Slide<TAxis>): boolean {
    return this.planOf(slide) !== undefined;
  }

  // Packs the tiles of the board toward the leading edge of each line, in place.
  // The board vacates every tile, then takes the packed tiles line by line.
  // So `occupiedCells()` lists the tiles in the order of the packed lines.
  // `merged` takes the tiles that the merges of this slide make, and `slid` the moves of the tiles
  // and the cells of the merges (#293). The new tile of the slide is not added yet.
  // A merge that makes the target of the state sets `targetReached`. The tile source and the score
  // do not change. The state compares a tile with the target by `equals()` of the bound (#524).
  // A slide that changes no cell, or a slide on an axis of another topology, throws a RangeError
  // before any change.
  slide(slide: Slide<TAxis>): void {
    const plan = this.planOf(slide);
    if (plan === undefined) throw new RangeError('The slide changes no cell of the board.');
    for (const [c] of this.board.occupiedCells()) this.board.vacate(c);
    for (const [c, cell] of plan.cells) this.board.occupy(c, cell);
    this.targetReached ||= plan.merged.some((tile) => tile.equals(this.target));
    this.merged = plan.merged;
    this.slid = new SlideRecord(plan.moves, plan.mergedAt);
  }

  // The engine adds the points of a turn in place. `Score.add()` refuses a total
  // above the largest safe integer, and the score stays as it was.
  addPoints(points: Score): void {
    this.score = this.score.add(points);
  }

  // True when this state is the state of the match `match`.
  belongsTo(match: MatchId): boolean {
    return this.matchId.equals(match);
  }

  // Two states with one `GameStateId` are the same state.
  // Their matches, their boards, their scores and their other values do not count.
  equals(other: BoardState<TCell, TCoord>): boolean {
    return other instanceof MergeState && this.stateId.equals(other.stateId);
  }

  // The photo of the state now. A tile and the tile source are values, so the photo shares them.
  // It holds a frozen list and a copy of the board.
  snapshot(): MergeSnapshot<TCell, TCoord, TAxis> {
    return new MergeSnapshot(
      this.stateId,
      this.matchId,
      this.board.clone(),
      this.score,
      this.targetReached,
      this.merged,
      this.tiles,
      new MergeView(this.targetReached),
      this.slid,
    );
  }

  // Takes back a photo of this state, in place. A photo of another state or of another board
  // changes nothing.
  restore(snapshot: MergeSnapshot<TCell, TCoord, TAxis>): void {
    checkOwnSnapshot(this.stateId, this.board, snapshot);
    this.board.restore(snapshot.boardCopy());
    this.tiles = snapshot.tileSource();
    this.targetReached = snapshot.hasReachedTarget();
    this.merged = [...snapshot.mergedTiles()];
    this.score = snapshot.scoreSoFar();
    this.slid = snapshot.lastSlide();
  }

  clone(): MergeState<TCell, TCoord, TAxis> {
    return new MergeState(
      this.stateId,
      this.matchId,
      this.board.clone(),
      this.tiles,
      this.target,
      this.targetReached,
      [...this.merged],
      this.score,
      this.slid,
    );
  }

  // The cells after the slide, line by line, the tiles that the merges make, the move of each tile
  // that changes its cell and the cell of each merge (#293), in the order of the merges.
  // It returns `undefined` when the slide changes no cell. It checks the axis at runtime,
  // because a cast passes the compiler. The state reads no field of the slide: it asks
  // the slide for its lines and for the order of each line (classes.md decision 43).
  // D23 of `docs/REQUIREMENTS.md` fixes the packing. The team accepted it on 2026-11-16 (#57):
  // a slide reads each line from its leading edge, and a tile merges at most once per move.
  // Source: issue #57 records this rule as the rule of 2048 that the question list cites.
  // AI (Claude Code) wrote the code (docs/ai-usage-log.md, row of 2026-11-06, #94).
  private planOf(slide: Slide<TAxis>):
    | {
        cells: [TCoord, TCell][];
        merged: TCell[];
        moves: TileMove<TCoord>[];
        mergedAt: TCoord[];
      }
    | undefined {
    const { board } = this;
    if (!slide.isAlong(board.axes())) return undefined;
    const cells: [TCoord, TCell][] = [];
    const merged: TCell[] = [];
    const moves: TileMove<TCoord>[] = [];
    const mergedAt: TCoord[] = [];
    let changed = false;
    for (const line of linesOf(board, slide)) {
      // The leading edge comes first.
      const ordered = slide.fromLeadingEdge(line);
      const packed = pack(
        ordered.flatMap((c) => tileAt(board, c)),
        merged,
      );
      ordered.forEach((c, i) => {
        const cell = packed[i]?.tile;
        if (cell !== undefined) cells.push([c, cell]);
        if (!isSameCell(board.occupantAt(c), cell)) changed = true;
        for (const from of packed[i]?.from ?? []) {
          if (!board.key(from).equals(board.key(c))) moves.push([from, c]);
        }
        if ((packed[i]?.from.length ?? 0) > 1) mergedAt.push(c);
      });
    }
    return changed ? { cells, merged, moves, mergedAt } : undefined;
  }
}

// Two cells are the same when both are empty, or when their tiles are equal.
// It asks `equals()` of the bound, not `canMergeWith()` (issue #524).
function isSameCell<TCell extends IMergeable<TCell>>(
  left: TCell | undefined,
  right: TCell | undefined,
): boolean {
  if (left === undefined || right === undefined) return left === right;
  return left.equals(right);
}

// The tile on `c` with its cell, or nothing when the cell is empty.
function tileAt<TCell, TCoord>(board: Board<TCell, TCoord>, c: TCoord): [TCoord, TCell][] {
  const cell = board.occupantAt(c);
  return cell === undefined ? [] : [[c, cell]];
}

// Every line of the board on the axis of the slide, each one once, in the order of `Board.line()`.
function linesOf<TCell, TCoord, TAxis extends GridAxis>(
  board: Board<TCell, TCoord, TAxis>,
  slide: Slide<TAxis>,
): TCoord[][] {
  const covered = new CoordKeyMap<TCoord>();
  const lines: TCoord[][] = [];
  for (const c of board.coordinates()) {
    if (covered.has(board.key(c))) continue;
    const line = [...slide.lineThrough(board, c)];
    for (const on of line) covered.set(board.key(on), on);
    lines.push(line);
  }
  return lines;
}

// Packs the tiles of one line toward its leading edge, the first tile first. Each tile comes with
// its cell. Two equal neighbors merge once, and the merged tile does not merge again in this move.
// It adds each merged tile to `merged`. Each packed tile keeps the cells that its tiles left:
// one cell, or two for a merge (#293).
function pack<TCell extends IMergeable<TCell>, TCoord>(
  tiles: readonly [TCoord, TCell][],
  merged: TCell[],
): { tile: TCell; from: TCoord[] }[] {
  const packed: { tile: TCell; from: TCoord[] }[] = [];
  for (let i = 0; i < tiles.length; i += 1) {
    const [at, tile] = tiles[i] as [TCoord, TCell];
    const behind = tiles[i + 1];
    if (behind !== undefined && tile.canMergeWith(behind[1])) {
      const made = tile.mergeWith(behind[1]);
      merged.push(made);
      packed.push({ tile: made, from: [at, behind[0]] });
      i += 1;
    } else {
      packed.push({ tile, from: [at] });
    }
  }
  return packed;
}
