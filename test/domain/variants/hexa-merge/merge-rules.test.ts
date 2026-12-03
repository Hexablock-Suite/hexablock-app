/** @jest-environment node */
import { AchievementCount } from '../../../../src/domain/achievements/achievement-count';
import { Outcome } from '../../../../src/domain/engine/events/outcome';
import { Seed } from '../../../../src/domain/engine/random/seed';
import { Score } from '../../../../src/domain/shared/score';
import { Board } from '../../../../src/domain/engine/board/board';
import { GameEngine } from '../../../../src/domain/engine/turn/game-engine';
import { MoveHistory } from '../../../../src/domain/engine/history/move-history';
import { UndoLimit } from '../../../../src/domain/engine/history/undo-limit';
import { GameId } from '../../../../src/domain/shared/game-id';
import { PlayingPhase } from '../../../../src/domain/engine/turn/game-phase';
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
import type { IMergeable } from '../../../../src/domain/variants/hexa-merge/mergeable';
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
import { MATCH_ID } from '../../../support/engine/match-id';
import { gameEndedEventsIn } from '../../../support/engine/game-ended';
import { BOARD_ID, STATE_ID } from '../../../support/engine/entity-ids';
import { mergeTileSource } from '../../../../src/domain/variants/hexa-merge/merge-tile-source';
import { accepts, firstValidMove } from '../../../support/engine/variant-game';
import { deliveries } from '../../../support/engine/value-receiver';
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

describe('MergeTile', () => {
  it('should_wrap_the_value_when_it_is_a_power_of_two_of_two_or_more', () => {
    expect(MergeTile.of(2).equals(MergeTile.of(2))).toBe(true);
    expect(MergeTile.of(1024).equals(MergeTile.of(1024))).toBe(true);
    expect(MergeTile.of(2).equals(MergeTile.of(1024))).toBe(false);
    for (const value of [0, 1, 3, 6, 2.5, -2, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => MergeTile.of(value)).toThrow(
        new RangeError(`A merge tile needs a power of two of 2 or more, not ${value}.`),
      );
    }
  });

  it('should_merge_into_one_tile_of_double_value_when_two_tiles_are_equal', () => {
    const a = MergeTile.of(4);
    const b = MergeTile.of(4);

    const merged = a.mergeWith(b);

    expect(a.canMergeWith(b)).toBe(true);
    expect(merged.equals(MergeTile.of(8))).toBe(true);
    expect(a.equals(MergeTile.of(4))).toBe(true);
    expect(b.equals(MergeTile.of(4))).toBe(true);
    expect(MergeTile.of(2).canMergeWith(MergeTile.of(4))).toBe(false);
    expect(() => MergeTile.of(2).mergeWith(MergeTile.of(4))).toThrow(
      new RangeError('A tile of 2 cannot merge with a tile of 4.'),
    );
  });

  // Issue #177: the state mapper of the Merge screen draws the number of each tile.
  // The value stays private, so the tile delivers it to a receiver of the edge.
  it('should_deliver_its_value_to_the_receiver_when_an_adapter_asks_for_the_number', () => {
    const tile = MergeTile.of(2).mergeWith(MergeTile.of(2));

    expect(deliveries(tile)).toEqual([4]);
    expect(deliveries(MergeTile.of(2048))).toEqual([2048]);
  });
});

describe('MergeRules', () => {
  it('should_move_the_tile_to_the_edge_when_it_slides_in_each_of_the_six_directions', () => {
    const cases: [HexAxis, SlideSense, HexCoord][] = [
      [HexAxis.q, SlideSense.forward, hex(2, 0)],
      [HexAxis.q, SlideSense.backward, hex(-2, 0)],
      [HexAxis.r, SlideSense.forward, hex(0, 2)],
      [HexAxis.r, SlideSense.backward, hex(0, -2)],
      [HexAxis.s, SlideSense.forward, hex(2, -2)],
      [HexAxis.s, SlideSense.backward, hex(-2, 2)],
    ];

    for (const [axis, toward, edge] of cases) {
      const { engine, rules } = mergeGame(mergeState([[hex(0, 0), 2]], 3));

      const outcome = playMove(engine, Slide.of(axis, toward));

      expect(rules).toBeInstanceOf(BaseGameRules);
      expect(outcome).toBe(Outcome.playing);
      expect(values(engine.snapshot())).toEqual({ [delivered(hexTopology.key(edge))]: 2 });
    }
  });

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
    expect(engine.currentPhase().canPlay()).toBe(true);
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
    const { engine, rules } = mergeGame(mergeState([[hex(0, 0), 2]], 3));
    // A cast passes the compiler, so the rules check the axis at runtime.
    const slide = Slide.of('t' as unknown as HexAxis, SlideSense.forward);

    const outcome = playMove(engine, slide);

    expect(accepts(rules, mergeStateOf(engine.snapshot()), slide)).toBe(false);
    expect(outcome).toBe(Outcome.playing);
    expect(values(engine.snapshot())).toEqual({ '0,0': 2 });
  });

  it('should_end_the_game_when_no_slide_changes_the_board', () => {
    // A full hexagon of seven cells where no two neighbors are equal.
    const stuck = mergeState([
      [hex(0, 0), 2],
      [hex(1, 0), 4],
      [hex(1, -1), 8],
      [hex(0, -1), 4],
      [hex(-1, 0), 8],
      [hex(-1, 1), 4],
      [hex(0, 1), 8],
    ]);
    const open = mergeState([[hex(0, 0), 2]]);
    const { engine, rules } = mergeGame(stuck);

    const outcome = playMove(engine, Slide.of(HexAxis.q, SlideSense.forward));

    // The stuck board has no valid move, so the end condition of `evaluate()` holds.
    expect([...rules.validMoves(stuck)]).toEqual([]);
    expect(rules.playTurn(open.clone(), firstValidMove(rules, open)).leadsTo()).toBe(
      Outcome.playing,
    );
    expect([...rules.validMoves(open)]).toHaveLength(6);
    expect(outcome).toBe(Outcome.playing);
    expect(values(engine.snapshot())).toEqual(values(stuck.snapshot()));
  });
});

// Edge cases of the walkthrough of PR #109 (issue #120).
describe('Merge edge cases', () => {
  it('should_throw_a_range_error_when_the_tile_value_is_negative_zero_or_negative_infinity', () => {
    // A tile value is a power of two of 2 or more. Any other number throws (merge-tile.ts).
    for (const value of [-0, Number.NEGATIVE_INFINITY]) {
      expect(() => MergeTile.of(value)).toThrow(RangeError);
      expect(() => MergeTile.of(value)).toThrow(
        `A merge tile needs a power of two of 2 or more, not ${value}.`,
      );
    }
  });

  it('should_throw_and_keep_the_game_when_a_tile_or_a_merge_leaves_the_safe_integers', () => {
    // 2^53 is a power of two, but it is not a safe integer (merge-tile.ts).
    const big = MergeTile.of(2 ** 52);
    const tooBig = 'A merge tile needs a power of two of 2 or more, not 9007199254740992.';
    const { engine } = mergeGame(
      mergeState(
        [
          [hex(1, 0), 2 ** 52],
          [hex(2, 0), 2 ** 52],
        ],
        3,
      ),
    );

    expect(() => MergeTile.of(2 ** 53)).toThrow(RangeError);
    expect(() => MergeTile.of(2 ** 53)).toThrow(tooBig);
    expect(() => big.mergeWith(MergeTile.of(2 ** 52))).toThrow(tooBig);
    // The rollback of a turn keeps the board and the phase (classes.md decision 21).
    expect(() => playMove(engine, Slide.of(HexAxis.q, SlideSense.forward))).toThrow(tooBig);
    expect(values(engine.snapshot())).toEqual({ '1,0': 2 ** 52, '2,0': 2 ** 52 });
    expect(engine.currentPhase()).toBe(PlayingPhase.instance);
    expect(engine.takeEvents()).toEqual([]);
  });

  it('should_merge_any_mergeable_cell_and_keep_the_game_when_its_merge_throws', () => {
    // The rules need only `IMergeable` from a cell (decision 8, mergeable.ts).
    // An exception leaves the board, the score and the phase (game-engine.ts).
    interface Chip extends IMergeable<Chip> {
      readonly label: string;
    }
    function chip(label: string, failing = false): Chip {
      return {
        label,
        canMergeWith: (other) => other.label === label,
        equals: (other) => other.label === label,
        mergeWith: (other) => {
          if (failing) throw new Error('The merge failed.');
          return chip(label + other.label);
        },
        asAchievementCount: () => AchievementCount.of(label.length),
      };
    }
    function chipGame(cells: readonly [HexCoord, Chip][]) {
      const board = new Board<Chip, HexCoord, HexAxis>(
        BOARD_ID,
        hexTopology.region(RegionSize.of(3)),
        hexTopology,
      );
      for (const [at, cell] of cells) board.occupy(at, cell);
      const engine = new GameEngine<
        Chip,
        HexCoord,
        Slide<HexAxis>,
        MergeState<Chip, HexCoord, HexAxis>
      >(MATCH_ID, GameId.of('hexa-merge'), new MergeRules<Chip, HexCoord, HexAxis>(), {
        score: () => Score.of(0),
      });
      engine.start(
        new MergeState(
          STATE_ID,
          MATCH_ID,
          board,
          new FixedListPieceSource<NewTile<Chip>>([]),
          chip('aaaa'),
        ),
      );
      return engine;
    }
    function labels(engine: ReturnType<typeof chipGame>): Record<string, string> {
      const out: Record<string, string> = {};
      for (const [at, cell] of engine.snapshot().boardCopy().occupiedCells())
        out[delivered(hexTopology.key(at))] = cell.label;
      return out;
    }
    const merging = chipGame([
      [hex(1, 0), chip('a')],
      [hex(2, 0), chip('a')],
    ]);
    const failing = chipGame([
      [hex(1, 0), chip('a', true)],
      [hex(2, 0), chip('a', true)],
    ]);

    const merged = playMove(merging, Slide.of(HexAxis.q, SlideSense.forward));

    expect(merged).toBe(Outcome.playing);
    expect(labels(merging)).toEqual({ '2,0': 'aa' });
    expect(() => playMove(failing, Slide.of(HexAxis.q, SlideSense.forward))).toThrow(
      'The merge failed.',
    );
    expect(failing.currentPhase()).toBe(PlayingPhase.instance);
    expect(labels(failing)).toEqual({ '1,0': 'a', '2,0': 'a' });
    // A slide on the axis r moves no chip into another, so no merge runs.
    expect(playMove(failing, Slide.of(HexAxis.r, SlideSense.forward))).toBe(Outcome.playing);
    expect(labels(failing)).toEqual({ '1,1': 'a', '2,0': 'a' });
  });

  it('should_end_the_game_when_the_board_is_empty', () => {
    // The game ends when no slide changes the board (merge-rules.ts).
    // On an empty board no tile moves, so no slide changes it.
    const empty = mergeState([], 2);
    const { engine, rules } = mergeGame(empty);

    const outcome = playMove(engine, Slide.of(HexAxis.q, SlideSense.forward));

    // No slide changes the empty board, so the end condition of `evaluate()` holds.
    expect([...rules.validMoves(empty)]).toEqual([]);
    expect(outcome).toBe(Outcome.playing);
    expect(values(engine.snapshot())).toEqual({});
    expect(engine.takeEvents()).toEqual([]);
  });
});

// Issue #524: the state compares two cells with `equals()` of the bound, never with
// `canMergeWith()`. The probe cell of this case gives two different answers.
// Two probes of one length can merge, and two probes of one label are equal.
// A rock is equal to a rock, but it merges with no cell.
describe('MergeState cell equality', () => {
  it('should_use_equality_and_not_can_merge_when_the_state_compares_two_cells', () => {
    interface Probe extends IMergeable<Probe> {
      readonly label: string;
      equals(other: Probe): boolean;
      asAchievementCount(): AchievementCount;
    }
    function probe(label: string): Probe {
      return {
        label,
        canMergeWith: (other) => label !== 'rock' && other.label.length === label.length,
        equals: (other) => other.label === label,
        mergeWith: (other) => probe(label + other.label),
        asAchievementCount: () => AchievementCount.of(label.length),
      };
    }
    function probeGame(cells: readonly [HexCoord, Probe][], target: Probe) {
      const board = new Board<Probe, HexCoord, HexAxis>(
        BOARD_ID,
        hexTopology.region(RegionSize.of(3)),
        hexTopology,
      );
      for (const [at, cell] of cells) board.occupy(at, cell);
      const engine = new GameEngine<
        Probe,
        HexCoord,
        Slide<HexAxis>,
        MergeState<Probe, HexCoord, HexAxis>
      >(MATCH_ID, GameId.of('hexa-merge'), new MergeRules<Probe, HexCoord, HexAxis>(), {
        score: () => Score.of(0),
      });
      engine.start(
        new MergeState(
          STATE_ID,
          MATCH_ID,
          board,
          new FixedListPieceSource<NewTile<Probe>>([]),
          target,
        ),
      );
      return engine;
    }
    const toEdge = Slide.of(HexAxis.q, SlideSense.forward);
    // The rock lies on the leading edge, so the slide changes no cell.
    const still = probeGame([[hex(2, 0), probe('rock')]], probe('aa'));
    // Two probes `a` merge into the probe `aa`.
    const pair: readonly [HexCoord, Probe][] = [
      [hex(1, 0), probe('a')],
      [hex(2, 0), probe('a')],
    ];
    const otherTarget = probeGame(pair, probe('bb'));
    const equalTarget = probeGame(pair, probe('aa'));

    const stillRockMoves = still.tryPlay(toEdge).wasAccepted();
    otherTarget.tryPlay(toEdge);
    equalTarget.tryPlay(toEdge);

    expect({
      slideOfTheStillRock: stillRockMoves,
      targetThatCanMergeButIsNotEqual: otherTarget.snapshot().hasReachedTarget(),
      targetThatIsEqual: equalTarget.snapshot().hasReachedTarget(),
    }).toEqual({
      slideOfTheStillRock: false,
      targetThatCanMergeButIsNotEqual: false,
      targetThatIsEqual: true,
    });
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
  it('should_change_the_same_state_object_when_a_slide_is_applied', () => {
    const rules = new MergeRules<MergeTile, HexCoord, HexAxis>();
    const state = mergeState([
      [hex(0, 0), 2],
      [hex(1, 0), 2],
    ]);
    const board = state.snapshot().boardCopy();

    const turn = rules.playTurn(state, Slide.of(HexAxis.q, SlideSense.backward));

    expect(turn.wasAccepted()).toBe(true);
    // The board keeps its id: the same board changes in place.
    expect(state.snapshot().boardCopy().equals(board)).toBe(true);
    expect(values(state.snapshot())).toEqual({ [delivered(hexTopology.key(hex(-1, 0)))]: 4 });
    expect(state.snapshot().mergedTiles()).toEqual([MergeTile.of(4)]);
  });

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

// Issue #413: only the template method calls the steps (classes.md decision 21).
// A `@ts-expect-error` line is a compile-time test: `pnpm typecheck` fails
// when the line compiles, because then the directive is unused.
describe('MergeRules steps', () => {
  it('should_reject_at_compile_time_when_a_caller_asks_a_step_of_the_merge_rules', () => {
    const rules = new MergeRules<MergeTile, HexCoord, HexAxis>();
    const askSteps = () => [
      // @ts-expect-error The step is protected (issue #413).
      rules.isValid(undefined as never, undefined as never),
      // @ts-expect-error The step is protected (issue #413).
      rules.apply(undefined as never, undefined as never),
      // @ts-expect-error The step is protected (issue #413).
      rules.resolve(undefined as never),
      // @ts-expect-error The step is protected (issue #413).
      rules.evaluate(undefined as never),
    ];

    expect(askSteps).toBeInstanceOf(Function);
  });
});
