/** @jest-environment node */
import { Outcome } from '../../../../src/domain/engine/events/outcome';
import { Seed } from '../../../../src/domain/engine/random/seed';
import { Score } from '../../../../src/domain/shared/score';
import { Board } from '../../../../src/domain/engine/board/board';
import { GameEngine } from '../../../../src/domain/engine/turn/game-engine';
import { MoveHistory } from '../../../../src/domain/engine/history/move-history';
import { UndoLimit } from '../../../../src/domain/engine/history/undo-limit';
import { GameId } from '../../../../src/domain/shared/game-id';
import { phaseShownBy } from '../../../support/engine/phase-name';
import { hex, HexAxis, type HexCoord } from '../../../../src/domain/engine/geometry/hex-topology';
import { FixedListPieceSource } from '../../../../src/domain/engine/random/piece-source';
import { RegionSize } from '../../../../src/domain/engine/geometry/region-size';
import { BaseGameRules } from '../../../../src/domain/engine/turn/rules';
import { MergeRules } from '../../../../src/domain/variants/hexa-merge/merge-rules';
import {
  MergeState,
  type MergeSnapshot,
} from '../../../../src/domain/variants/hexa-merge/merge-state';
import { MergeTile } from '../../../../src/domain/variants/hexa-merge/merge-tile';
import type { NewTile } from '../../../../src/domain/variants/hexa-merge/new-tile';
import { Slide, SlideSense } from '../../../../src/domain/variants/hexa-merge/slide';
import {
  hexTopology,
  mergeGame,
  mergeState,
  mergeStateFor,
  valueOf,
  values,
  type HexMergeState,
  mergeStateOf,
} from '../../../support/variants/hexa-merge/merge-game';
import {
  labelCell,
  labelGame,
  labelsOf,
  type LabelCell,
} from '../../../support/variants/hexa-merge/label-cell';
import { MergeMoveMother } from '../../../support/mothers/move-merge-mother';
import { MATCH_ID } from '../../../support/engine/match-id';
import { gameEndedEventsIn } from '../../../support/engine/game-ended';
import { BOARD_ID, STATE_ID } from '../../../support/engine/entity-ids';
import { mergeTileSource } from '../../../../src/domain/variants/hexa-merge/merge-tile-source';
import { accepts, firstValidMove } from '../../../support/engine/variant-game';
import type { IScoringPolicy } from '../../../../src/domain/engine/turn/scoring-policy';
import { delivered } from '../../../support/engine/value-receiver';
import { playMove } from '../../../support/engine/play-move';

// The rules suite of Hexa Merge (statement §1.4, APP-NFR-12).
// The tests play through `GameEngine.tryPlay()` and the rules contract, on the real hex geometry.
// They code against the proposal on issue #57, «Propuesta, pendiente del equipo»:
// a slide merges from the leading edge, and a tile merges at most once per move.

function total(state: HexMergeState | MergeSnapshot<MergeTile, HexCoord, HexAxis>): number {
  if (state instanceof MergeState) return total(state.snapshot());
  return Object.values(values(state)).reduce((sum, value) => sum + value, 0);
}

describe('Hexa Merge rules', () => {
  it.each<[HexAxis, SlideSense, HexCoord]>([
    [HexAxis.q, SlideSense.forward, hex(2, 0)],
    [HexAxis.q, SlideSense.backward, hex(-2, 0)],
    [HexAxis.r, SlideSense.forward, hex(0, 2)],
    [HexAxis.r, SlideSense.backward, hex(0, -2)],
    [HexAxis.s, SlideSense.forward, hex(2, -2)],
    [HexAxis.s, SlideSense.backward, hex(-2, 2)],
  ])(
    'should_move_the_tile_to_the_edge_when_it_slides_in_each_of_the_six_directions',
    (axis, toward, edge) => {
      const { engine, rules } = mergeGame(mergeState([[hex(0, 0), 2]], 3));

      const outcome = playMove(engine, Slide.of(axis, toward));

      expect(rules).toBeInstanceOf(BaseGameRules);
      expect(outcome).toBe(Outcome.playing);
      expect(values(engine.snapshot())).toEqual({ [delivered(hexTopology.key(edge))]: 2 });
    },
  );

  it('should_merge_two_equal_tiles_into_one_of_double_value_when_they_collide', () => {
    const { engine } = mergeGame(
      mergeState(
        [
          [hex(-2, 0), 2],
          [hex(1, 0), 2],
          [hex(-2, 1), 2],
          [hex(0, 1), 4],
        ],
        3,
      ),
    );

    playMove(engine, Slide.of(HexAxis.q, SlideSense.forward));

    expect(values(engine.snapshot())).toEqual({ '2,0': 4, '1,1': 4, '0,1': 2 });
  });

  it('should_merge_from_the_leading_edge_once_per_tile_when_three_or_four_equal_tiles_line_up', () => {
    const { engine } = mergeGame(
      mergeState(
        [
          // 2 2 2 → 4 2
          [hex(-2, 0), 2],
          [hex(-1, 0), 2],
          [hex(0, 0), 2],
          // 2 2 2 2 → 4 4
          [hex(-2, 1), 2],
          [hex(-1, 1), 2],
          [hex(0, 1), 2],
          [hex(1, 1), 2],
          // 4 2 2 → 4 4, not 8
          [hex(-1, -1), 4],
          [hex(0, -1), 2],
          [hex(1, -1), 2],
        ],
        3,
      ),
    );

    playMove(engine, Slide.of(HexAxis.q, SlideSense.forward));

    expect(values(engine.snapshot())).toEqual({
      '2,0': 4,
      '1,0': 2,
      '1,1': 4,
      '0,1': 4,
      '2,-1': 4,
      '1,-1': 4,
    });
  });

  it('should_keep_the_merged_tiles_as_the_gain_of_the_move_when_a_slide_merges', () => {
    const { engine } = mergeGame(
      mergeState(
        [
          [hex(-2, 0), 2],
          [hex(0, 0), 2],
          [hex(-2, 1), 4],
          [hex(-1, 1), 4],
        ],
        3,
      ),
    );
    const before = engine.snapshot();

    playMove(engine, Slide.of(HexAxis.q, SlideSense.forward));
    const merged = engine.snapshot();
    playMove(engine, Slide.of(HexAxis.r, SlideSense.backward));
    const plain = engine.snapshot();

    expect(
      merged
        .mergedTiles()
        .map(valueOf)
        .sort((a, b) => a - b),
    ).toEqual([4, 8]);
    expect(total(merged)).toBe(total(before));
    expect(plain.mergedTiles()).toEqual([]);
    expect(total(plain)).toBe(total(before));
  });

  it('should_keep_playing_and_mark_the_target_when_a_merge_makes_the_target_tile', () => {
    const { engine } = mergeGame(
      mergeStateFor(
        MergeTile.of(8),
        [
          [hex(-2, 0), 4],
          [hex(0, 0), 4],
        ],
        3,
      ),
    );

    const outcome = playMove(engine, Slide.of(HexAxis.q, SlideSense.forward));
    const reached = engine.snapshot();
    const next = playMove(engine, Slide.of(HexAxis.q, SlideSense.backward));

    expect(outcome).toBe(Outcome.playing);
    expect(reached.hasReachedTarget()).toBe(true);
    expect(values(reached)).toEqual({ '2,0': 8 });
    expect(next).toBe(Outcome.playing);
    expect(values(engine.snapshot())).toEqual({ '-2,0': 8 });
    expect(engine.snapshot().hasReachedTarget()).toBe(true);
    expect(phaseShownBy(engine, Slide.of(HexAxis.q, SlideSense.backward))).toBe('playing');
    expect(gameEndedEventsIn(engine.takeEvents())).toEqual([]);
  });

  it('should_reject_the_slide_and_keep_the_board_when_no_tile_moves_that_way', () => {
    const { engine, rules } = mergeGame(mergeState([[hex(2, 0), 2]], 3));
    const slide = Slide.of(HexAxis.q, SlideSense.forward);

    const outcome = playMove(engine, slide);

    expect(accepts(rules, mergeStateOf(engine.snapshot()), slide)).toBe(false);
    expect(outcome).toBe(Outcome.playing);
    expect(values(engine.snapshot())).toEqual({ '2,0': 2 });
    expect(
      accepts(rules, mergeStateOf(engine.snapshot()), Slide.of(HexAxis.q, SlideSense.backward)),
    ).toBe(true);
  });

  it('should_reject_the_slide_when_its_axis_is_not_an_axis_of_the_topology', () => {
    const { engine } = mergeGame(mergeState([[hex(0, 0), 2]], 3));
    // A cast passes the compiler, so the rules check the axis at runtime.
    const slide = Slide.of('t' as unknown as HexAxis, SlideSense.forward);

    expect(engine.tryPlay(slide).wasAccepted()).toBe(false);
    expect(values(engine.snapshot())).toEqual({ '0,0': 2 });
  });

  // The game ends only after the new tile of an accepted slide (MER-11). So a game that starts on
  // such a board rejects every slide and stays in play.
  it.each([
    {
      board: 'a full board with no two equal neighbors',
      tiles: [
        [hex(0, 0), 2],
        [hex(1, 0), 4],
        [hex(1, -1), 8],
        [hex(0, -1), 4],
        [hex(-1, 0), 8],
        [hex(-1, 1), 4],
        [hex(0, 1), 8],
      ] as [HexCoord, number][],
    },
    { board: 'an empty board', tiles: [] },
  ])(
    'should_reject_every_slide_and_stay_in_play_when_the_game_starts_on_a_board_that_no_slide_changes',
    ({ tiles }) => {
      const start = mergeState(tiles);
      const { engine } = mergeGame(start);

      const turns = MergeMoveMother.everySlide().map((slide) => engine.tryPlay(slide));

      expect(turns.map((turn) => turn.wasAccepted())).toEqual(Array(6).fill(false));
      expect(turns.map((turn) => turn.leadsTo())).toEqual(Array(6).fill(Outcome.playing));
      expect(values(engine.snapshot())).toEqual(values(start.snapshot()));
      expect(engine.takeEvents()).toEqual([]);
    },
  );
});

// Edge cases of the walkthrough of PR #109 (issue #120).
describe('Merge edge cases', () => {
  it('should_throw_and_keep_the_game_when_the_tile_of_a_merge_leaves_the_safe_integers', () => {
    // The merge makes 2^53. It is a power of two, but it is not a safe integer (merge-tile.ts).
    const { engine } = mergeGame(
      mergeState(
        [
          [hex(1, 0), 2 ** 52],
          [hex(2, 0), 2 ** 52],
        ],
        3,
      ),
    );

    // The rollback of a turn keeps the board and the phase (classes.md decision 21).
    expect(() => playMove(engine, Slide.of(HexAxis.q, SlideSense.forward))).toThrow(
      new RangeError('A merge tile needs a power of two of 2 or more, not 9007199254740992.'),
    );
    expect(values(engine.snapshot())).toEqual({ '1,0': 2 ** 52, '2,0': 2 ** 52 });
    // A slide on the axis r merges no tile, so the probe of the phase runs no merge.
    expect(phaseShownBy(engine, Slide.of(HexAxis.r, SlideSense.forward))).toBe('playing');
    expect(engine.takeEvents()).toEqual([]);
  });

  it('should_merge_two_equal_cells_when_the_cells_are_not_merge_tiles', () => {
    const game = labelGame([
      [hex(1, 0), labelCell('a')],
      [hex(2, 0), labelCell('a')],
    ]);

    const outcome = playMove(game, Slide.of(HexAxis.q, SlideSense.forward));

    expect(outcome).toBe(Outcome.playing);
    expect(labelsOf(game)).toEqual({ '2,0': 'aa' });
  });

  it('should_keep_the_board_and_play_another_slide_when_the_merge_of_two_cells_throws', () => {
    const failing = (): LabelCell => ({
      ...labelCell('a'),
      mergeWith: () => {
        throw new Error('The merge failed.');
      },
    });
    const game = labelGame([
      [hex(1, 0), failing()],
      [hex(2, 0), failing()],
    ]);

    expect(() => playMove(game, Slide.of(HexAxis.q, SlideSense.forward))).toThrow(
      'The merge failed.',
    );
    expect(labelsOf(game)).toEqual({ '1,0': 'a', '2,0': 'a' });

    // A slide on the axis r moves no cell into another, so no merge runs.
    expect(game.tryPlay(Slide.of(HexAxis.r, SlideSense.forward)).wasAccepted()).toBe(true);
    expect(labelsOf(game)).toEqual({ '1,1': 'a', '2,0': 'a' });
  });
});

// Issue #524: two cells that can merge are not always equal cells.
describe('Hexa Merge with cells that merge by another rule than equality', () => {
  const toEdge = Slide.of(HexAxis.q, SlideSense.forward);

  it('should_reject_the_slide_when_a_cell_that_merges_with_no_cell_lies_on_the_leading_edge', () => {
    const game = labelGame([[hex(2, 0), labelCell('rock', () => false)]]);

    expect(game.tryPlay(toEdge).wasAccepted()).toBe(false);
  });

  // Two cells of one length can merge. The slide makes the cell `aa` from two cells `a`.
  it.each([
    { target: 'bb', reached: false },
    { target: 'aa', reached: true },
  ])('should_reach_the_target_only_when_the_made_cell_is_equal_to_it', ({ target, reached }) => {
    const cell = (label: string) => labelCell(label, (one, other) => one.length === other.length);
    const game = labelGame(
      [
        [hex(1, 0), cell('a')],
        [hex(2, 0), cell('a')],
      ],
      cell(target),
    );

    playMove(game, toEdge);

    expect(game.snapshot().hasReachedTarget()).toBe(reached);
  });
});

// Issue #426: the state keeps the target, and the rules pass no target.
describe('MergeRules target', () => {
  // An undo takes back the photo in place, so the state keeps its target.
  // The same slide then reaches the target again.
  it('should_reach_the_target_of_the_state_again_when_the_slide_that_made_it_is_undone_and_played_again', () => {
    const board = new Board<MergeTile, HexCoord, HexAxis>(
      BOARD_ID,
      hexTopology.region(RegionSize.of(2)),
      hexTopology,
    );
    board.occupy(hex(0, 0), MergeTile.of(2));
    board.occupy(hex(1, 0), MergeTile.of(2));
    const engine = new GameEngine<MergeTile, HexCoord, Slide<HexAxis>, HexMergeState>(
      MATCH_ID,
      GameId.of('hexa-merge'),
      new MergeRules<MergeTile, HexCoord, HexAxis>(),
      { score: () => Score.of(0) },
      new MoveHistory(UndoLimit.of(1)),
    );
    const start = new MergeState(
      STATE_ID,
      MATCH_ID,
      board,
      new FixedListPieceSource<NewTile<MergeTile>>([]),
      MergeTile.of(4),
    );
    const slide = Slide.of(HexAxis.q, SlideSense.backward);
    const reached = () => engine.snapshot().hasReachedTarget();
    const seen: boolean[] = [];

    engine.start(start);
    seen.push(reached());
    playMove(engine, slide);
    seen.push(reached());
    engine.undo();
    seen.push(reached());
    playMove(engine, slide);
    seen.push(reached());
    engine.start(start);
    seen.push(reached());
    playMove(engine, slide);
    seen.push(reached());

    expect(seen).toEqual([false, true, false, true, false, true]);
  });
});

// R7: the Merge state is an entity, so it keeps its object. A slide changes it in place.
describe('MergeRules in place', () => {
  // The engine plays a turn on a copy of its state. So a turn that throws after the slide
  // and the new tile changed the copy leaves the state of the game as it was.
  it('should_keep_the_snapshot_when_the_turn_throws_after_the_slide_changed_the_state', () => {
    const failing: IScoringPolicy<HexMergeState> = {
      score: () => {
        throw new Error('The scoring fails.');
      },
    };
    const start = mergeState(
      [
        [hex(0, 0), 2],
        [hex(1, 0), 2],
      ],
      2,
      mergeTileSource(Seed.of(3)),
    );
    const { engine, rules } = mergeGame(start, failing);
    const facts = (state: MergeSnapshot<MergeTile, HexCoord, HexAxis>) => ({
      cells: state.boardCopy().occupiedCells(),
      merged: state.mergedTiles(),
      targetReached: state.hasReachedTarget(),
      nextTile: state.tileSource().nextPiece(),
      score: state.scoreSoFar(),
    });
    const before = facts(engine.snapshot());

    expect(() => playMove(engine, firstValidMove(rules, mergeStateOf(engine.snapshot())))).toThrow(
      'The scoring fails.',
    );
    expect(facts(engine.snapshot())).toEqual(before);
  });
});
