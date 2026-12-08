import type { GridAxis } from '../domain/engine/geometry/grid-topology';
import type { Slide } from '../domain/variants/hexa-merge/slide';
import type { SlideWay } from './merge-slide-ways';
import type { MoveCodec } from './move-codec';

// The move codec of Hexa Merge (#530): the compass name of the slide, as `"north-east"`.
// It matches the slide against the ways of the board figure that `MergeMoveMapper` keeps,
// so the slide needs no new member.
export class MergeMoveCodec implements MoveCodec<Slide<GridAxis>> {
  // The version of the saved record of Hexa Merge (#705). Raise it with a change that makes an old
  // saved game of this game replay to another board.
  readonly version = 4;

  constructor(private readonly ways: readonly SlideWay[]) {}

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
