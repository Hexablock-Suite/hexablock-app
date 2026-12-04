/** @jest-environment node */
import { HexAxis } from '../../src/domain/engine/geometry/hex-topology';
import { Score } from '../../src/domain/shared/score';
import { MergeMoveMother, type TileAt } from '../support/mothers/move-merge-mother';
import { MergeMovesTestingApi } from '../support/testing-api/moves/merge-moves-testing-api';

// The target bonus of Hexa Merge, the jury variation «a different scoring policy» (APP-NFR-06,
// issue #554). The slide that first makes the target tile scores 1000 more points. The cases play
// through `ApplyMove` of the composition root, which takes the scoring of `MergeFactory`.

const { forward, backward, boardOf } = MergeMoveMother;

// The game of the composition root, started from a chosen board of its size with no new tile.
const rootGameWith = (tiles: readonly TileAt[]) =>
  new MergeMovesTestingApi().givenTheGameOfTheRootThatStartsWith(boardOf(tiles, 3));

describe('Hexa Merge target bonus', () => {
  it('should_add_1000_points_to_the_merged_value_when_a_slide_first_makes_the_target_tile', async () => {
    const api = await rootGameWith([
      [0, 0, 1024],
      [1, 0, 1024],
    ]).whenAMoveIsPlayed(forward(HexAxis.q));

    // 2048 for the merge and 1000 for the target.
    api.thenTheScoreIs(Score.of(3048));
  });

  it('should_add_no_second_bonus_when_a_later_slide_keeps_the_target_tile', async () => {
    const api = rootGameWith([
      [0, 0, 1024],
      [1, 0, 1024],
    ]);

    await api.whenAMoveIsPlayed(forward(HexAxis.q));
    await api.whenAMoveIsPlayed(backward(HexAxis.q));

    api.thenTheScoreIs(Score.of(3048));
  });

  it('should_score_only_the_merged_value_when_a_slide_makes_no_target_tile', async () => {
    const api = await rootGameWith([
      [0, 0, 2],
      [1, 0, 2],
    ]).whenAMoveIsPlayed(forward(HexAxis.q));

    api.thenTheScoreIs(Score.of(4));
  });
});
