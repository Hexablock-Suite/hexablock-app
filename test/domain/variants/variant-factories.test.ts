/** @jest-environment node */
import { TriangleAxis } from '../../../src/domain/engine/geometry/triangle-topology';
import { SquareAxis } from '../../../src/domain/engine/geometry/square-topology';
import { HexAxis } from '../../../src/domain/engine/geometry/hex-topology';
import { Outcome } from '../../../src/domain/engine/events/outcome';
import type { BoardState } from '../../../src/domain/engine/board/board-state';
import type { Cloneable } from '../../../src/domain/engine/cloneable';
import type { GeometryFactory } from '../../../src/domain/engine/geometry/geometry-factory';
import { HexGeometry } from '../../../src/domain/engine/geometry/hex-geometry';
import { RegionSize } from '../../../src/domain/engine/geometry/region-size';
import { SquareGeometry } from '../../../src/domain/engine/geometry/square-geometry';
import { TriangleGeometry } from '../../../src/domain/engine/geometry/triangle-geometry';
import type { IVariantFactory } from '../../../src/domain/engine/factory/variant-factory';
import { MergeFactory, MergeSettings } from '../../../src/domain/variants/hexa-merge/merge-factory';
import { MergeTile } from '../../../src/domain/variants/hexa-merge/merge-tile';
import { phaseNameOf } from '../../support/engine/phase-name';
import {
  firstValidMove,
  gameIdOf,
  startVariant,
  liveStateOf,
} from '../../support/engine/variant-game';
import { variantIdOf } from '../../support/variants/variant-id';
import { fitFactory, threeDominoFitFactory } from '../../support/variants/hexa-fit/fit-game';
import { linesFactory } from '../../support/variants/hexa-lines/lines-game';
import { mergeFactory } from '../../support/variants/hexa-merge/merge-game';
import { sortFactory } from '../../support/variants/hexa-sort/sort-game';
import { seededRandom } from '../../support/engine/step-random';
import { playMove } from '../../support/engine/play-move';

// The engine runs the four variants through one code path (issue 99, APP-FR-03).
// `playOnce()` reads only `IVariantFactory`: it has no branch on the game id.

function playOnce<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
  TPiece,
>(factory: IVariantFactory<TCell, TCoord, TMove, TState, TPiece>) {
  const { engine, rules } = startVariant(factory);
  const outcome = playMove(engine, firstValidMove(rules, liveStateOf(factory, engine.snapshot())));
  return {
    gameId: variantIdOf(gameIdOf(factory)),
    outcome,
    phase: phaseNameOf(engine.currentPhase()),
  };
}

// The count of moves that a game takes back after it plays `moves` moves.
// The limit of a history is private, so the test reads it through the undo of the root.
function undosAfter<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
  TPiece,
>(factory: IVariantFactory<TCell, TCoord, TMove, TState, TPiece>, moves: number): number {
  const { engine, rules } = startVariant(factory);
  for (let played = 0; played < moves; played += 1) {
    playMove(engine, firstValidMove(rules, liveStateOf(factory, engine.snapshot())));
  }
  let undone = 0;
  while (engine.canUndo()) {
    engine.undo();
    undone += 1;
  }
  return undone;
}

// The #64 check (APP-FR-16). The settings hold no coordinate,
// so the argument of `startMerge()` is the only thing that changes between two figures.
const mergeSettings = MergeSettings.of(RegionSize.of(2), MergeTile.of(2048));

function startMerge<TCoord>(geometry: GeometryFactory<TCoord>) {
  const factory = new MergeFactory(geometry, mergeSettings, seededRandom(7));
  const { engine, rules } = startVariant(factory);
  const board = engine.snapshot().boardCopy();
  const tiles = board.occupiedCells().length;
  const outcome = playMove(engine, firstValidMove(rules, liveStateOf(factory, engine.snapshot())));
  return { cells: board.coordinates().length, axes: board.axes(), tiles, outcome };
}

describe('IVariantFactory', () => {
  it('should_play_each_variant_through_the_same_path_when_the_engine_gets_the_four_factories', () => {
    const results = [
      playOnce(linesFactory()),
      playOnce(fitFactory()),
      playOnce(sortFactory()),
      playOnce(mergeFactory()),
    ];

    expect(results.map((r) => [r.gameId, r.outcome])).toEqual([
      ['hexa-lines', Outcome.playing],
      ['hexa-fit', Outcome.victory],
      ['hexa-sort', Outcome.playing],
      ['hexa-merge', Outcome.playing],
    ]);
    expect(new Set(results.map((r) => r.gameId)).size).toBe(4);
  });

  // The limit of a history is private, so no test reads «no limit» itself.
  // A long Fit game takes back every move: far more than the limit of 1 that Merge has,
  // the only limit that a variant uses.
  it('should_take_back_every_move_of_a_long_fit_game_when_another_variant_stops_at_its_limit', () => {
    expect(undosAfter(threeDominoFitFactory(), 50)).toBe(50);
    expect(undosAfter(mergeFactory(), 3)).toBe(1);
  });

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
