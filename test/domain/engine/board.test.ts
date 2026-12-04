/** @jest-environment node */
import { Board } from '../../../src/domain/engine/board/board';
import { BoardShape } from '../../../src/domain/engine/geometry/board-shape';
import { CoordKey } from '../../../src/domain/engine/geometry/coord-key';
import { Distance } from '../../../src/domain/engine/geometry/distance';
import type { GridTopology } from '../../../src/domain/engine/geometry/grid-topology';
import { RegionSize } from '../../../src/domain/engine/geometry/region-size';
import { Turns } from '../../../src/domain/engine/geometry/turns';
import { BOARD_ID } from '../../support/engine/entity-ids';

// A one-dimensional topology: a coordinate is an integer on a strip.
// It exists only in this test, so the board test needs no real geometry.
// The strip has one axis. It has `equals()`, as the engine asks.
function named(name: string): { readonly name: string; equals(other: unknown): boolean } {
  const value = { name, equals: (other: unknown) => other === value };
  return value;
}
const X = named('x');

// One step along the strip: forward adds 1, and backward takes 1 away.
const strip = { forward: (c: number) => c + 1, backward: (c: number) => c - 1 };

const stripTopology: GridTopology<number> = {
  fullTurn: () => Turns.of(2),
  key: (c) => CoordKey.of(String(c)),
  neighbors: (c) => [c - 1, c + 1],
  axes: () => [X],
  rotate: (c, turns) => turns.applyTo(c, (at) => -at, stripTopology),
  translate: (c, offset) => c + offset,
  translationOffset: (from, to) => to - from,
  *line(_axis, through, contains) {
    let start = through;
    while (contains(start - 1)) start -= 1;
    for (let c = start; contains(c); c += 1) yield c;
  },
  // The cells at the distance of the radius: one for radius 0, and two for any other radius.
  ring: (center, radius) =>
    [...radius.offsets(center, strip)].filter((c) =>
      radius.measures(Distance.of(Math.abs(c - center))),
    ),
  region: (size) => BoardShape.of([...size.indexes(0, strip)]),
};

// The board covers the cells 0 to 4.
function newBoard(): Board<string, number> {
  return new Board(BOARD_ID, stripTopology.region(RegionSize.of(5)), stripTopology);
}

describe('Board', () => {
  it('should_walk_the_whole_axis_inside_the_shape_when_line_is_read', () => {
    expect([...newBoard().line(X, 2)]).toEqual([0, 1, 2, 3, 4]);
  });

  it('should_drop_neighbors_outside_the_shape_when_neighborhood_is_read', () => {
    const board = newBoard();

    expect([...board.neighborhood(0)]).toEqual([1]);
    expect([...board.neighborhood(2)]).toEqual([1, 3]);
  });

  it('should_yield_nothing_when_a_line_starts_outside_the_board', () => {
    const board = newBoard();

    expect([...board.line(X, 5)]).toEqual([]);
    expect([...board.line(X, -1)]).toEqual([]);
  });
});
