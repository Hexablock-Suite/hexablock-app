/** @jest-environment node */
import { Outcome } from '../../../../src/domain/engine/events/outcome';
import { Score } from '../../../../src/domain/shared/score';
import { ClearedStacks } from '../../../../src/domain/variants/hexa-sort/cleared-stacks';
import { square } from '../../../support/engine/square-topology';
import {
  placeFrom,
  row,
  sortGame,
  sortState,
  stack,
  tiles,
} from '../../../support/variants/hexa-sort/sort-game';
import { SortScoring } from '../../../../src/domain/variants/hexa-sort/sort-scoring';
import type { SquareCoord } from '../../../support/engine/square-topology';
import { playMove } from '../../../support/engine/play-move';

// The Sort scoring of issue #98. It codes the accepted rule of issue #59 (D22):
// 10 points per tile of a cleared stack. The Sort stars have their own suite.
// Every test drives the game through `GameEngine.tryPlay()`, so the engine adds the points.

describe('Hexa Sort scoring', () => {
  it('should_score_no_points_and_keep_the_score_when_the_turn_clears_no_stack', () => {
    const game = sortGame(
      sortState({
        board: row(3, [[square(0, 0), stack('blue', ...tiles('red', 9))]]),
        offered: [stack('green', 'red'), stack('yellow'), stack('blue')],
      }),
      new SortScoring<SquareCoord>(),
    );
    playMove(game, placeFrom(0, 1));

    expect(playMove(game, placeFrom(1, 2))).toBe(Outcome.playing);

    expect(game.snapshot().goalsReached()).toEqual(ClearedStacks.of(1));
    expect(game.snapshot().scoreSoFar()).toEqual(Score.of(110));
  });
});
