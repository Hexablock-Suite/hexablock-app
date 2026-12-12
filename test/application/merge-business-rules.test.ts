/** @jest-environment node */
import { MergeSavedGameMother } from '../support/mothers/merge-saved-game-mother';
import { MergeMoveMother, type TileAt } from '../support/mothers/move-merge-mother';
import { MergeMovesTestingApi } from '../support/testing-api/moves/merge-moves-testing-api';
import { SeededMergeGameTestingApi } from '../support/testing-api/moves/merge-starts-testing-api';

// The slide, merge, new tile, target, score and end rules of Hexa Merge, MER-02 to MER-15 of
// section 12 of `docs/REQUIREMENTS.md` (issue #562). Each case plays its slides through `ApplyMove`
// on the real engine, with `MergeRules` and `MergeScoring`, as the composition root builds them.
// Most cases start from a chosen board, because a match of the factory draws its first tiles
// from a seed. A board of size 3 is the hexagon of radius 2 (19 cells), and a board of size 2
// is the hexagon of radius 1 (7 cells). A chosen board gets no new tile, unless the case gives it
// a tile source. A rejected slide gives no state, so a case then plays one valid slide
// and reads the board after it.
// The cases of the offer to continue, MER-13, enter through `ApplyMove` and `UndoMove` of the
// composition root, which wires the offer (issue #578). The root continues a short saved game of the
// target 8, one slide before its first tile of 8 (issue #854). MER-14 has the registered target.
// The cases of MER-01 and MER-10 are in `merge-tile-values.test.ts` and
// `start-game-board-size.test.ts` (issue #579). MER-09 has its case in `game-use-cases.test.ts`.

const { axis, forward, backward, boardOf, oneCellLeftAndNoMerge } = MergeMoveMother;

// A Merge game that starts from a chosen board of `size` with the tiles `[q, r, value]`.
function mergeBoard(tiles: readonly TileAt[], size: number, seed?: number) {
  return new MergeMovesTestingApi().givenABoard(boardOf(tiles, size, seed));
}

// A slide on each axis of the hexagon of radius 2, from the board `initial`. The tile of 2 and
// the tile of 4 lie on the line of the axis through the center, one cell on each side of it.
// The tile of 8 lies on a parallel line. No two tiles merge, so the slide only moves them.
// Each row gives the tiles after the slide forward and after the slide backward.
const SLIDE_ROWS: [keyof typeof axis, TileAt[], TileAt[], TileAt[]][] = [
  [
    'q',
    [
      [-1, 0, 2],
      [1, 0, 4],
      [0, -1, 8],
    ],
    [
      [1, 0, 2],
      [2, 0, 4],
      [2, -1, 8],
    ],
    [
      [-2, 0, 2],
      [-1, 0, 4],
      [-1, -1, 8],
    ],
  ],
  [
    'r',
    [
      [0, -1, 2],
      [0, 1, 4],
      [1, 0, 8],
    ],
    [
      [0, 1, 2],
      [0, 2, 4],
      [1, 1, 8],
    ],
    [
      [0, -2, 2],
      [0, -1, 4],
      [1, -2, 8],
    ],
  ],
  [
    's',
    [
      [-1, 1, 2],
      [1, -1, 4],
      [1, 0, 8],
    ],
    [
      [1, -1, 2],
      [2, -2, 4],
      [2, -1, 8],
    ],
    [
      [-2, 2, 2],
      [-1, 1, 4],
      [-1, 2, 8],
    ],
  ],
];

describe('MER-02 a slide moves all tiles to the edge along an axis, in either sense', () => {
  it.each(SLIDE_ROWS)(
    'should_move_every_tile_to_the_edge_when_the_slide_runs_forward_on_each_of_the_3_axes',
    async (name, initial, afterForward) => {
      const api = await mergeBoard(initial, 3).whenAMoveIsPlayed(forward(axis[name]));

      api.thenTheTilesAre(afterForward);
    },
  );

  it.each(SLIDE_ROWS)(
    'should_move_every_tile_to_the_edge_when_the_slide_runs_backward_on_each_of_the_3_axes',
    async (name, initial, _afterForward, afterBackward) => {
      const api = await mergeBoard(initial, 3).whenAMoveIsPlayed(backward(axis[name]));

      api.thenTheTilesAre(afterBackward);
    },
  );
});

describe('MER-03 two equal tiles that collide merge, and different tiles do not', () => {
  it('should_keep_both_tiles_when_two_different_tiles_collide', async () => {
    const api = await mergeBoard(
      [
        [0, 0, 2],
        [1, 0, 4],
      ],
      3,
    ).whenAMoveIsPlayed(forward(axis.q));

    api
      .thenTheTilesAre([
        [1, 0, 2],
        [2, 0, 4],
      ])
      .thenNoTileIsMerged()
      .thenTheScoreShows(0);
  });
});

describe('MER-04 merging starts at the leading edge, and each tile merges once per slide', () => {
  it('should_make_one_pair_and_keep_one_tile_when_3_equal_tiles_line_up', async () => {
    const api = await mergeBoard(
      [
        [-1, 0, 2],
        [0, 0, 2],
        [1, 0, 2],
      ],
      3,
    ).whenAMoveIsPlayed(forward(axis.q));

    // The pair next to the leading edge (2, 0) merges. The last tile of 2 stays behind it.
    api
      .thenTheTilesAre([
        [1, 0, 2],
        [2, 0, 4],
      ])
      .thenTheMergedTileValuesAre([4]);
  });

  it('should_make_2_tiles_when_4_equal_tiles_line_up', async () => {
    const api = await mergeBoard(
      [
        [-2, 0, 2],
        [-1, 0, 2],
        [0, 0, 2],
        [1, 0, 2],
      ],
      3,
    ).whenAMoveIsPlayed(forward(axis.q));

    // Each tile of 4 merged once in this slide, so the two tiles of 4 do not merge again.
    // Both merges score, although they make the same value.
    api
      .thenTheTilesAre([
        [1, 0, 4],
        [2, 0, 4],
      ])
      .thenTheMergedTileValuesAre([4, 4])
      .thenTheScoreShows(4 + 4);
  });
});

describe('MER-05 a slide that does not change the board is rejected', () => {
  // The tile lies on the forward edge of its line, so the slide forward on q changes nothing.
  const AT_THE_EDGE: readonly TileAt[] = [[2, 0, 2]];

  it('should_answer_move_rejected_when_a_slide_changes_nothing', async () => {
    const api = await mergeBoard(AT_THE_EDGE, 3, 1).whenAMoveIsPlayed(forward(axis.q));

    api.thenItFailsWith('move-rejected');
  });

  // The rejected slide drew no tile: the next slide gives the board of a game with no rejection.
  it('should_add_the_tile_of_a_game_with_no_rejection_when_a_slide_follows_a_rejected_slide', async () => {
    const api = await mergeBoard(AT_THE_EDGE, 3, 1)
      .givenTheSlidePlayedOnAGameWithNoRejection(boardOf(AT_THE_EDGE, 3, 1), backward(axis.q))
      .givenARejectedSlide(forward(axis.q))
      .whenAMoveIsPlayed(backward(axis.q));

    api.thenNoTileIsMerged().thenTheTileCountIs(2).thenTheTilesAreThoseOfTheGameWithNoRejection();
  });
});

describe('MER-06 after each valid slide, one new tile appears in a random empty cell', () => {
  it('should_fill_the_only_empty_cell_when_a_slide_leaves_one_empty_cell', async () => {
    const api = await new MergeMovesTestingApi()
      .givenABoard(oneCellLeftAndNoMerge(1))
      .whenAMoveIsPlayed(forward(axis.q));

    api.thenNoSpaceIsFree().thenTheOnlyOtherTileMatches(
      [
        [0, 0, 16],
        [1, 0, 32],
        [0, -1, 64],
        [1, -1, 128],
        [-1, 1, 256],
        [0, 1, 512],
      ],
      /^-1,0:(2|4)$/,
    );
  });
});

// A slide forward on q of one tile of 2 on (0, 0). The slid tile then lies on (1, 0). The seed picks
// the draw of the new tile, and the chance of a 4 is the one of the game, 0.1.
function newTileAfterOneSlide(seed: number) {
  return mergeBoard([[0, 0, 2]], 2, seed).whenAMoveIsPlayed(forward(axis.q));
}

describe('MER-07 the new tile is a 4 with probability 0.1 and a 2 otherwise', () => {
  it('should_add_a_4_when_the_chance_draw_is_just_below_the_limit', async () => {
    const api = await newTileAfterOneSlide(MergeMoveMother.SEED_JUST_BELOW_THE_CHANCE_OF_A_4);

    api.thenTheTileValuesBesidesAre([1, 0, 2], ['4']);
  });

  it('should_add_a_2_when_the_chance_draw_is_just_over_the_limit', async () => {
    const api = await newTileAfterOneSlide(MergeMoveMother.SEED_JUST_OVER_THE_CHANCE_OF_A_4);

    api.thenTheTileValuesBesidesAre([1, 0, 2], ['2']);
  });
});

describe('MER-08 the new tiles repeat with the same seed', () => {
  // Each slide of the hexagon, twice in a row.
  const slides = [...MergeMoveMother.everySlide(), ...MergeMoveMother.everySlide()];
  const last = MergeMoveMother.everySlide().at(-1)!;

  // A game of the seed 7 before its last slide, beside a game of the seed `other` after it.
  const gameBeside = (other: number) =>
    new SeededMergeGameTestingApi()
      .givenAnotherGameWithTheSeed(other, slides)
      .givenAGameWithTheSeed(7, slides.slice(0, -1));

  it('should_give_the_same_new_tiles_when_two_merge_games_start_with_the_same_seed', async () => {
    const api = await gameBeside(7).whenASlideIsTried(last);

    api.thenMoreAnswersShowTilesThan(4).thenItShowsTheSameGameAsTheOther();
  });

  it('should_give_other_new_tiles_when_two_merge_games_start_with_different_seeds', async () => {
    const api = await gameBeside(8).whenASlideIsTried(last);

    api.thenItShowsAnotherGameThanTheOther();
  });
});

describe('MER-11 the game ends when no slide changes the board, after the new tile', () => {
  it('should_answer_game_over_when_no_slide_changes_the_board_after_the_new_tile', async () => {
    const api = await new MergeMovesTestingApi()
      .givenABoard(oneCellLeftAndNoMerge(1))
      .whenAMoveIsPlayed(forward(axis.q));

    api.thenNoSpaceIsFree().thenTheGameIsOver();
  });

  it('should_keep_playing_when_the_board_is_full_and_one_merge_is_possible', async () => {
    // The tile of 16 on (0, -1) is the neighbor on the axis r of the tile of 16 that the slide
    // makes on (0, 0), so a slide on r still merges them.
    const api = await mergeBoard(
      [
        [-1, 0, 8],
        [0, 0, 8],
        [1, 0, 32],
        [0, -1, 16],
        [1, -1, 128],
        [-1, 1, 256],
        [0, 1, 512],
      ],
      2,
      1,
    ).whenAMoveIsPlayed(forward(axis.q));

    api.thenNoSpaceIsFree().thenTheGameGoesOn();
  });
});

// Two tiles of 1024 that the slide forward on q merges into the target 2048.
const TWO_TILES_OF_1024: readonly TileAt[] = [
  [0, 0, 1024],
  [1, 0, 1024],
];

describe('MER-12 making the target tile marks the target as reached, and the game goes on', () => {
  it('should_mark_the_target_reached_when_a_slide_makes_the_target_tile', async () => {
    const api = await mergeBoard(TWO_TILES_OF_1024, 3).whenAMoveIsPlayed(forward(axis.q));

    api.thenTheTilesAndTheTargetFlagAre([[2, 0, 2048]], true);
  });

  it('should_keep_playing_when_a_slide_makes_the_target_tile', async () => {
    const api = await mergeBoard(TWO_TILES_OF_1024, 3).whenAMoveIsPlayed(forward(axis.q));

    api.thenTheGameGoesOn();
  });

  it('should_keep_the_target_reached_when_the_player_slides_on_after_the_target', async () => {
    const api = await mergeBoard(TWO_TILES_OF_1024, 3)
      .givenAPlayedMove(forward(axis.q))
      .whenAMoveIsPlayed(backward(axis.q));

    api.thenTheTilesAndTheTargetFlagAre([[-2, 0, 2048]], true).thenTheGameGoesOn();
  });
});

describe('MER-13 the app offers to continue when a slide reaches the target', () => {
  // The target is 8, and the slide forward on q makes the first tile of 8.
  const oneSlideBeforeTheTarget = () =>
    new MergeMovesTestingApi().givenASavedGameOfTheRootWithTheTarget(
      8,
      MergeSavedGameMother.oneSlideBeforeATileOf8(),
    );
  const withTheTarget: readonly TileAt[] = [
    [-1, -1, 2],
    [1, 0, 2],
    [2, 0, 8],
  ];

  it('should_offer_to_continue_when_a_slide_makes_the_target_for_the_first_time', async () => {
    const api = await oneSlideBeforeTheTarget().whenAMoveIsPlayed(forward(axis.q));

    api.thenTheTilesAre(withTheTarget).thenTheOfferToContinueIs(true);
  });

  it('should_offer_nothing_when_a_later_slide_keeps_the_target', async () => {
    const api = await oneSlideBeforeTheTarget()
      .givenAPlayedMove(forward(axis.q))
      .whenAMoveIsPlayed(backward(axis.q));

    api
      .thenTheTilesAre([
        [-2, 0, 2],
        [-2, 1, 2],
        [-1, -1, 2],
        [-1, 0, 8],
      ])
      .thenTheOfferToContinueIs(false);
  });

  it('should_offer_nothing_when_the_slide_that_made_the_target_is_undone', async () => {
    const api = await oneSlideBeforeTheTarget()
      .givenAPlayedMove(forward(axis.q))
      .whenTheSlideIsUndone();

    api
      .thenTheTilesAre([
        [-2, 0, 2],
        [1, 0, 4],
        [2, 0, 4],
      ])
      .thenTheOfferToContinueIs(false);
  });

  it('should_offer_to_continue_again_when_the_slide_that_made_the_target_is_undone_and_played_again', async () => {
    const api = await oneSlideBeforeTheTarget()
      .givenAPlayedMove(forward(axis.q))
      .givenTheSlideIsUndone()
      .whenAMoveIsPlayed(forward(axis.q));

    api.thenTheTilesAre(withTheTarget).thenTheOfferToContinueIs(true);
  });

  it('should_clear_the_target_flag_when_the_slide_that_made_the_target_is_undone', async () => {
    const api = await new MergeMovesTestingApi()
      .givenAnUndoableBoard(boardOf(TWO_TILES_OF_1024, 3))
      .givenAPlayedMove(forward(axis.q))
      .whenTheSlideIsUndone();

    api.thenTheTilesAndTheTargetFlagAre(TWO_TILES_OF_1024, false);
  });
});

describe('MER-14 the target of the registered game is 2048', () => {
  // The first slide forward on q makes a second tile of 1024, and the next one makes a 2048.
  const twoSlidesBeforeTheTarget = () =>
    new MergeMovesTestingApi().givenTheRegisteredGameWithTheBoard(
      boardOf(
        [
          [-2, 0, 1024],
          [0, 0, 512],
          [1, 0, 512],
        ],
        3,
      ),
    );

  it('should_not_mark_the_target_when_the_registered_merge_game_makes_a_tile_of_1024', async () => {
    const api = await twoSlidesBeforeTheTarget().whenAMoveIsPlayed(forward(axis.q));

    api.thenTheTilesAndTheTargetFlagAre(
      [
        [1, 0, 1024],
        [2, 0, 1024],
      ],
      false,
    );
  });

  it('should_mark_the_target_reached_when_the_registered_merge_game_makes_a_tile_of_2048', async () => {
    const api = await twoSlidesBeforeTheTarget()
      .givenAPlayedMove(forward(axis.q))
      .whenAMoveIsPlayed(forward(axis.q));

    api.thenTheTilesAndTheTargetFlagAre([[2, 0, 2048]], true);
  });
});

describe('MER-15 the score adds the value of each tile that a merge makes', () => {
  it('should_add_the_value_of_the_merged_tile_to_the_score_when_a_slide_makes_1_merge', async () => {
    // A seeded source adds a new tile after the slide, and that tile adds no points.
    const api = await mergeBoard(
      [
        [0, 0, 8],
        [1, 0, 8],
      ],
      3,
      1,
    ).whenAMoveIsPlayed(forward(axis.q));

    api.thenTheTileCountIs(2).thenTheScoreShows(16);
  });

  it('should_add_both_values_when_a_slide_makes_2_merges', async () => {
    const api = await mergeBoard(
      [
        [0, 0, 8],
        [1, 0, 8],
        [-1, 1, 2],
        [0, 1, 2],
      ],
      3,
      1,
    ).whenAMoveIsPlayed(forward(axis.q));

    // The tile of 16 on the line r = 0 and the tile of 4 on the line r = 1.
    api.thenTheTileCountIs(3).thenTheScoreShows(16 + 4);
  });
});
