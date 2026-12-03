import { frozenListOf } from './frozen-list';
import type { RandomSource } from './random-source';
import type { IRandomSeeded } from './random-seeded';
import { Mulberry32Random } from './mulberry32-random';
import type { Seed } from './seed';

// Strategy and Iterator (classes.md decision 32). The variant factory picks the source,
// and a caller reads the pieces with `for...of`.
// A source is a value object (classes.md decision 51): no operation changes it.
// A draw has two named queries, because a pair has no field (issue #520): `nextPiece()` gives
// the next piece, and `afterDraw()` gives the source after that piece. The source stays at its
// position, so two calls of `nextPiece()` on one source give the same piece.
// A state that draws keeps the next source in place of its source (classes.md decision 31).
// A state, its photo and its copy share one source, and none of them copies it.
// `for...of` reads the pieces from the position of the source and changes nothing,
// so a second `for...of` gives the same pieces.
export interface IPieceSource<TPiece> extends Iterable<TPiece> {
  hasNext(): boolean;
  nextPiece(): TPiece;
  afterDraw(): IPieceSource<TPiece>;
  [Symbol.iterator](): Iterator<TPiece>;
}

// The pieces of a source from its position, until `hasNext()` is false.
// It follows the next source from draw to draw, so it changes no source.
// A caller that reads an endless source stops itself.
export function* piecesFrom<TPiece>(source: IPieceSource<TPiece>): Iterator<TPiece> {
  let current = source;
  while (current.hasNext()) {
    yield current.nextPiece();
    current = current.afterDraw();
  }
}

// An endless source: `hasNext()` is always true. The seed fixes the sequence.
// The seed is a `Seed`, which checks its own range (classes.md decision 48).
// The seed is private. `isSeededWith()` tells whether the source draws from a seed (issue #234).
// So `[...source]` and `Array.from(source)` never return: a caller reads it with
// `for...of` and `break`, or with `nextPiece()` and `afterDraw()`.
// `draw` turns the random source into one piece, so the variant decides what a piece is.
// The first call of `nextPiece()` or `afterDraw()` clones the random source and draws from the
// clone once. The source keeps that piece and the next source, so a later call does not draw
// again and the draw function runs once for each piece, as it did with `take()`. This cache does
// not change what the source gives. The next source holds the clone, so this source keeps its
// generator state.
export class SeededPieceSource<TPiece> implements IPieceSource<TPiece>, IRandomSeeded {
  private random: RandomSource;
  // The piece of the next draw and the source after it, after the first draw.
  private drawnPiece: TPiece | undefined;
  private drawnRest: SeededPieceSource<TPiece> | undefined;

  constructor(
    private readonly seed: Seed,
    private readonly draw: (random: RandomSource) => TPiece,
  ) {
    this.random = Mulberry32Random.from(seed);
  }

  // True when the source takes its randomness from `seed`.
  isSeededWith(seed: Seed): boolean {
    return this.seed.equals(seed);
  }

  hasNext(): boolean {
    return true;
  }

  nextPiece(): TPiece {
    this.drawOnce();
    return this.drawnPiece as TPiece;
  }

  afterDraw(): SeededPieceSource<TPiece> {
    return this.drawOnce();
  }

  // Draws the next piece on the first call only, and gives the source after it.
  private drawOnce(): SeededPieceSource<TPiece> {
    if (this.drawnRest !== undefined) return this.drawnRest;
    const random = this.random.clone();
    this.drawnPiece = this.draw(random);
    // The next source is new, so the write of its generator changes no source in use.
    const rest = new SeededPieceSource(this.seed, this.draw);
    rest.random = random;
    this.drawnRest = rest;
    return rest;
  }

  [Symbol.iterator](): Iterator<TPiece> {
    return piecesFrom(this);
  }
}

// A finite source: it ends after its last piece, so the Fit tray is finite.
// `nextPiece()` or `afterDraw()` at the end throws a RangeError.
// The source copies its list once with `frozenListOf()`. Each next source shares that copy.
// A list that holds `undefined` throws a RangeError, because `undefined` is not a piece.
export class FixedListPieceSource<TPiece> implements IPieceSource<TPiece> {
  private pieces: readonly TPiece[];
  private index = 0;

  constructor(pieces: readonly TPiece[]) {
    this.pieces = frozenListOf(pieces);
  }

  hasNext(): boolean {
    return this.index < this.pieces.length;
  }

  nextPiece(): TPiece {
    this.checkNotEnded();
    return this.pieces[this.index] as TPiece;
  }

  afterDraw(): FixedListPieceSource<TPiece> {
    this.checkNotEnded();
    // The next source is new, so the writes of its list and position change no source in use.
    const rest = new FixedListPieceSource<TPiece>([]);
    rest.pieces = this.pieces;
    rest.index = this.index + 1;
    return rest;
  }

  [Symbol.iterator](): Iterator<TPiece> {
    return piecesFrom(this);
  }

  // Throws a RangeError when the source has no piece left.
  private checkNotEnded(): void {
    if (!this.hasNext()) throw new RangeError('The piece source has no piece left.');
  }
}
