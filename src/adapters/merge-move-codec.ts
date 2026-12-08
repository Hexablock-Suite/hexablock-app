import type { GridAxis } from '../domain/engine/geometry/grid-topology';
import type { Slide } from '../domain/variants/hexa-merge/slide';
import type { MoveCodec } from './move-codec';

// One way that this codec turns into the data of a saved game and back (issue #779): only the
// compass name and the slide. It is the structural input of the constructor, so the codec reads
// no presentation adapter: the `SlideWay` of `merge-slide-ways.ts` holds these two members and
// the screen angle, and layer 4 hands its ways to both the mapper and this codec.
export interface MergeCodecWay {
  readonly compass: string;
  readonly move: Slide<GridAxis>;
}

// The move codec of Hexa Merge (#530): the compass name of the slide, as `"north-east"`.
// It matches the slide against the ways of the board figure that `MergeMoveMapper` keeps,
// so the slide needs no new member.
export class MergeMoveCodec implements MoveCodec<Slide<GridAxis>> {
  // The version of the saved record of Hexa Merge (#705). Raise it with a change that makes an old
  // saved game of this game replay to another board.
  readonly version = 4;

  constructor(private readonly ways: readonly MergeCodecWay[]) {}

  toData(move: Slide<GridAxis>): unknown {
    const way = this.ways.find((candidate) => candidate.move.equals(move));
    if (way === undefined) throw new RangeError('The board has no way for this slide.');
    return way.compass;
  }

  toMove(data: unknown): Slide<GridAxis> {
    const way = this.ways.find((candidate) => candidate.compass === data);
    if (way === undefined) throw new RangeError('The saved data names no way of the board.');
    return way.move;
  }
}
