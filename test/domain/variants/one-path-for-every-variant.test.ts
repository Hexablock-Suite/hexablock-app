/** @jest-environment node */
import { TriangleAxis } from '../../../src/domain/engine/geometry/triangle-topology';
import { SquareAxis } from '../../../src/domain/engine/geometry/square-topology';
import { HexAxis } from '../../../src/domain/engine/geometry/hex-topology';
import { Outcome } from '../../../src/domain/engine/events/outcome';
import type { GeometryFactory } from '../../../src/domain/engine/geometry/geometry-factory';
import { HexGeometry } from '../../../src/domain/engine/geometry/hex-geometry';
import { RegionSize } from '../../../src/domain/engine/geometry/region-size';
import { SquareGeometry } from '../../../src/domain/engine/geometry/square-geometry';
import { TriangleGeometry } from '../../../src/domain/engine/geometry/triangle-geometry';
import { BoardShape } from '../../../src/domain/engine/geometry/board-shape';
import { Color } from '../../../src/domain/engine/color';
import { TopologyId } from '../../../src/domain/shared/topology-id';
import { Piece } from '../../../src/domain/engine/board/piece';
import { CellNode, ShapeGroup } from '../../../src/domain/engine/geometry/shape-node';
import { Turns } from '../../../src/domain/engine/geometry/turns';
import { FitFactory } from '../../../src/domain/variants/hexa-fit/fit-factory';
import { FitLevel } from '../../../src/domain/variants/hexa-fit/fit-level';
import { PlaceFitPiece } from '../../../src/domain/variants/hexa-fit/fit-move';
import { CellCount } from '../../../src/domain/variants/hexa-lines/cell-count';
import { LinesFactory, LinesSettings } from '../../../src/domain/variants/hexa-lines/lines-factory';
import { ColorStack } from '../../../src/domain/variants/hexa-sort/color-stack';
import { GoalCount } from '../../../src/domain/variants/hexa-sort/goal-count';
import { SortFactory } from '../../../src/domain/variants/hexa-sort/sort-factory';
import { SortLevel } from '../../../src/domain/variants/hexa-sort/sort-level';
import { ManualClock } from '../../support/engine/manual-clock';
import { delivered } from '../../support/engine/value-receiver';
import { fitViewData } from '../../support/variants/view-data';
import { MergeFactory, MergeSettings } from '../../../src/domain/variants/hexa-merge/merge-factory';
import { MergeTile } from '../../../src/domain/variants/hexa-merge/merge-tile';
import { firstValidMove, startVariant, liveStateOf } from '../../support/engine/variant-game';
import { A } from '../../support/variants/hexa-fit/fit-game';
import { seededDraw } from '../../support/engine/step-random';
import { playMove } from '../../support/engine/play-move';

// The engine runs every variant through one code path (issue 99, APP-FR-03).
// `game-use-cases.test.ts` plays the four variants through the use cases.

// The #64 check (APP-FR-16). The settings hold no coordinate,
// so the argument of `startMerge()` is the only thing that changes between two figures.
const mergeSettings = MergeSettings.of(RegionSize.of(2), MergeTile.of(2048));

function startMerge<TCoord>(geometry: GeometryFactory<TCoord>) {
  const factory = new MergeFactory(geometry, mergeSettings);
  const { engine, rules } = startVariant(factory, seededDraw(7));
  const board = engine.snapshot().boardCopy();
  const tiles = board.occupiedCells().length;
  const move = firstValidMove(rules, liveStateOf(factory, engine.snapshot()));
  const outcome = playMove(engine, move);
  return { cells: board.coordinates().length, axes: board.axes(), tiles, outcome };
}

// Gives the tests of one figure. The result keeps the coordinate type inside it.
// The tests read the figure only through the `GeometryFactory` contract.
// `family` is the family of the geometry. The geometry keeps it private (issue #234).
function figureTests<TCoord>(
  geometry: GeometryFactory<TCoord>,
  family: TopologyId,
  cellCount: number,
): () => void {
  const size = RegionSize.of(2);
  const origin = geometry.createCoord([0, 0]);
  const next = geometry.createCoord([1, 0]);
  const topology = geometry.createTopology();
  const keys = (cells: readonly TCoord[]) => cells.map((c) => delivered(topology.key(c)));
  const region = keys(topology.region(size).coordinates());

  // A level of two cells and one domino that covers them.
  function fitLevel(named: TopologyId): FitLevel<TCoord> {
    const domino = new ShapeGroup([new CellNode(origin), new CellNode(next)]);
    return FitLevel.of(named, BoardShape.of([origin, next]), [new Piece(domino, A)], []);
  }

  return () => {
    it('should_start_lines_on_the_region_of_the_geometry_when_the_lines_factory_gets_it', () => {
      const factory = new LinesFactory(
        geometry,
        LinesSettings.of(size, [new CellNode(origin)], [Color.of('red')]),
      );
      const { engine, rules } = startVariant(factory);
      const start = engine.snapshot();

      const outcome = playMove(engine, firstValidMove(rules, liveStateOf(factory, start)));

      expect(region).toHaveLength(cellCount);
      expect(keys(start.boardCopy().coordinates())).toEqual(region);
      expect(start.boardCopy().occupiedCells()).toEqual([]);
      expect(start.trayPieces()).toHaveLength(3);
      expect(outcome).toBe(Outcome.playing);
      expect(engine.snapshot().lastPlacedCells()).toEqual(CellCount.of(1));
      expect(engine.snapshot().trayPieces()).toHaveLength(2);
    });

    it('should_start_sort_on_the_region_of_the_geometry_when_the_sort_factory_gets_it', () => {
      const offered = ColorStack.of([Color.of('red')]);
      const factory = new SortFactory(
        geometry,
        SortLevel.fixed(size, GoalCount.of(5), [offered, offered]),
        new ManualClock(),
      );
      const { engine, rules } = startVariant(factory);
      const start = engine.snapshot();

      const outcome = playMove(engine, firstValidMove(rules, liveStateOf(factory, start)));

      expect(keys(start.boardCopy().coordinates())).toEqual(region);
      expect(start.boardCopy().occupiedCells()).toEqual([]);
      expect(start.trayStacks()[0]?.equals(ColorStack.of([Color.of('red')]))).toBe(true);
      expect(outcome).toBe(Outcome.playing);
      expect(engine.snapshot().boardCopy().occupiedCells()).toHaveLength(1);
    });

    it('should_start_and_win_the_fit_level_when_its_topology_names_the_geometry', () => {
      const { engine } = startVariant(
        new FitFactory(geometry, fitLevel(family), new ManualClock()),
      );
      const start = engine.snapshot();

      const outcome = playMove(engine, new PlaceFitPiece(A, Turns.of(0), origin));

      expect(keys(start.boardCopy().coordinates())).toEqual(keys([origin, next]));
      expect(
        fitViewData(start.view()).remaining.map((piece) => delivered(piece.occupant())),
      ).toEqual(['a']);
      expect(outcome).toBe(Outcome.victory);
    });
  };
}

const figures = [
  ['hex', figureTests(new HexGeometry(), TopologyId.hex, 7)],
  ['square', figureTests(new SquareGeometry(), TopologyId.square, 4)],
  ['triangle', figureTests(new TriangleGeometry(), TopologyId.triangle, 8)],
] as const;

describe('every variant through one code path', () => {
  it('should_change_the_figure_of_the_game_when_only_the_geometry_factory_changes', () => {
    expect([
      startMerge(new HexGeometry()),
      startMerge(new SquareGeometry()),
      startMerge(new TriangleGeometry()),
    ]).toEqual([
      { cells: 7, axes: [HexAxis.q, HexAxis.r, HexAxis.s], tiles: 2, outcome: Outcome.playing },
      { cells: 4, axes: [SquareAxis.col, SquareAxis.row], tiles: 2, outcome: Outcome.playing },
      {
        cells: 8,
        axes: [TriangleAxis.row, TriangleAxis.downRight, TriangleAxis.downLeft],
        tiles: 2,
        outcome: Outcome.playing,
      },
    ]);
  });
});

describe.each(figures)('the %s figure', (_name, tests) => {
  tests();
});
