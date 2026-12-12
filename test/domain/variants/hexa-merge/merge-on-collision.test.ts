/** @jest-environment node */
import { Outcome } from '../../../../src/domain/engine/events/outcome';
import { phaseShownBy } from '../../../support/engine/phase-name';
import { hex, HexAxis, type HexCoord } from '../../../../src/domain/engine/geometry/hex-topology';
import { Slide, SlideSense } from '../../../../src/domain/variants/hexa-merge/slide';
import { mergeGame, mergeState, values } from '../../../support/variants/hexa-merge/merge-game';
import {
  labelCell,
  labelGame,
  labelsOf,
  type LabelCell,
} from '../../../support/variants/hexa-merge/label-cell';
import { MergeMoveMother } from '../../../support/mothers/move-merge-mother';
import { playMove } from '../../../support/engine/play-move';

// The rules suite of Hexa Merge (statement §1.4, APP-NFR-12).
// The tests play through `GameEngine.tryPlay()`, on the real hex geometry.
// They code against the proposal on issue #57, «Propuesta, pendiente del equipo»:
// a slide merges from the leading edge, and a tile merges at most once per move.
// `merge-business-rules.test.ts` checks the rules MER-02 to MER-15 through the use cases.

describe('Hexa Merge rules', () => {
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
