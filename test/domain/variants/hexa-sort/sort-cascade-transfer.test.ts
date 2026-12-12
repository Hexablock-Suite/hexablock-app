/** @jest-environment node */
import { Outcome } from '../../../../src/domain/engine/events/outcome';
import { phaseShownBy } from '../../../support/engine/phase-name';
import { Moves } from '../../../../src/domain/shared/moves';
import { SeededPieceSource } from '../../../../src/domain/engine/random/piece-source';
import { Seed } from '../../../../src/domain/engine/random/seed';
import { ClearedStacks } from '../../../../src/domain/variants/hexa-sort/cleared-stacks';
import type { SortSnapshot, SortState } from '../../../../src/domain/variants/hexa-sort/sort-state';
import { TileCount } from '../../../../src/domain/variants/hexa-sort/tile-count';
import { square, type SquareCoord } from '../../../support/engine/square-topology';
import {
  chipsAt,
  placeFrom,
  row,
  sortGame,
  sortState,
  stack,
  tiles,
  trayOf,
} from '../../../support/variants/hexa-sort/sort-game';
import type { IScoringPolicy } from '../../../../src/domain/engine/turn/scoring-policy';
import { playMove } from '../../../support/engine/play-move';

// Edge cases of the walkthrough of PR #108 (issue #120).
describe('SortRules edge cases', () => {
  it('should_clear_the_placed_stack_and_count_a_goal_when_its_top_run_already_holds_ten_or_more', () => {
    // A top run of 10 or more removes the whole stack and counts one goal (issue #56).
    // The cascade starts at the placed stack (sort-rules.ts), so no neighbor is needed.
    const game = sortGame(
      sortState({
        board: row(3),
        offered: [stack('blue', ...tiles('red', 12)), stack('green')],
        goalsNeeded: 2,
      }),
    );

    const outcome = playMove(game, placeFrom(0, 1));

    const state = game.snapshot();
    expect(outcome).toBe(Outcome.playing);
    expect(chipsAt(game, 1)).toEqual([]);
    expect(state.goalsReached()).toEqual(ClearedStacks.of(1));
    expect(state.clearedStackHeights()).toEqual([TileCount.of(13)]);
    expect(trayOf(state)).toEqual([[], ['green'], []]);
  });

  it('should_throw_and_keep_the_game_when_the_source_throws_on_the_next_stack', () => {
    // The rollback covers the whole state and the phase (classes.md decision 21).
    // The tray takes three stacks at the start, so the fourth draw is the first refill.
    let draws = 0;
    const source = new SeededPieceSource(Seed.of(1), () => {
      draws += 1;
      if (draws > 3) throw new Error('The source failed.');
      return stack('red');
    });
    const game = sortGame(sortState({ board: row(5), source }));
    playMove(game, placeFrom(0, 0));
    playMove(game, placeFrom(1, 2));

    // The third placement empties the tray, and the refill throws.
    expect(() => playMove(game, placeFrom(2, 4))).toThrow('The source failed.');

    const state = game.snapshot();
    expect(phaseShownBy(game, placeFrom(2, 4))).toBe('playing');
    expect([chipsAt(game, 0), chipsAt(game, 2), chipsAt(game, 4)]).toEqual([['red'], ['red'], []]);
    expect(trayOf(state)).toEqual([[], [], ['red']]);
    expect(state.lastPlacedAt()).toEqual(square(2, 0));
    expect(state.moveCount()).toEqual(Moves.of(2));
    expect(state.goalsReached()).toEqual(ClearedStacks.of(0));
  });
});

// R7: the engine plays a turn on a copy of its state. The Sort state changes in place,
// so a turn that throws after the stack moved and cleared leaves the state of the game.
describe('SortRules atomic turn', () => {
  it('should_keep_the_snapshot_when_the_turn_throws_after_the_stack_changed_the_state', () => {
    const failing: IScoringPolicy<SortState<SquareCoord>> = {
      score: () => {
        throw new Error('The scoring fails.');
      },
    };
    const engine = sortGame(
      sortState({ board: row(2), offered: [stack('red', 'red'), stack('blue')], goalsNeeded: 3 }),
      failing,
    );
    const facts = (state: SortSnapshot<SquareCoord>) => ({
      cells: state.boardCopy().occupiedCells(),
      tray: state.trayStacks(),
      goalsDone: state.goalsReached(),
      clearedTiles: [...state.clearedStackHeights()],
      placedAt: state.lastPlacedAt(),
      score: state.scoreSoFar(),
      moves: state.moveCount(),
    });
    const before = facts(engine.snapshot());

    expect(() => playMove(engine, placeFrom(0, 0, 0))).toThrow('The scoring fails.');
    expect(facts(engine.snapshot())).toEqual(before);
  });
});
