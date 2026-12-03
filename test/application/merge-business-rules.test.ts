/** @jest-environment node */
import { ApplyMove } from '../../src/application/game/apply-move';
import type { MoveResult } from '../../src/application/game/move-result';
import { Outcome } from '../../src/domain/engine/events/outcome';
import { HexAxis, hex, type HexCoord } from '../../src/domain/engine/geometry/hex-topology';
import { Mulberry32Random } from '../../src/domain/engine/random/mulberry32-random';
import { Seed } from '../../src/domain/engine/random/seed';
import { GameId } from '../../src/domain/shared/game-id';
import { Score } from '../../src/domain/shared/score';
import { Chance } from '../../src/domain/variants/hexa-merge/chance';
import { MergeFactory } from '../../src/domain/variants/hexa-merge/merge-factory';
import { MergeScoring } from '../../src/domain/variants/hexa-merge/merge-scoring';
import type { MergeSnapshot, MergeView } from '../../src/domain/variants/hexa-merge/merge-state';
import type { MergeTile } from '../../src/domain/variants/hexa-merge/merge-tile';
import { mergeTileSource } from '../../src/domain/variants/hexa-merge/merge-tile-source';
import { Slide, SlideSense } from '../../src/domain/variants/hexa-merge/slide';
import { CompositionRoot } from '../../src/infrastructure/composition-root';
import {
  errorOf,
  gameUseCases,
  MemoryGameRepository,
  valueOf,
} from '../support/application/game-use-cases';
import { RecordingLogger } from '../support/application/recording-logger';
import { RecordingPublisher } from '../support/application/recording-publisher';
import { BOARD_ID, STATE_ID } from '../support/engine/entity-ids';
import { dataOf, gameEndedEventsIn } from '../support/engine/game-ended';
import { ManualClock } from '../support/engine/manual-clock';
import { MATCH_ID } from '../support/engine/match-id';
import { delivered } from '../support/engine/value-receiver';
import {
  type HexMergeState,
  hexTopology,
  mergeFactory,
  mergeGame,
  mergeState,
  valueOf as tileValueOf,
} from '../support/variants/hexa-merge/merge-game';
import { tileMergedDataOf } from '../support/variants/hexa-merge/tile-merged';
import { mergeViewData } from '../support/variants/view-data';

// The slide, merge, new tile, target, score and end rules of Hexa Merge, MER-02 to MER-15 of
// section 12 of `docs/REQUIREMENTS.md` (issue #562). Each case plays its slides through `ApplyMove`
// on the real engine, with `MergeRules` and `MergeScoring`, as the composition root builds them.
// Most cases start from a chosen board, because a match of the factory draws its first tiles
// from a seed. A board of size 3 is the hexagon of radius 2 (19 cells), and a board of size 2
// is the hexagon of radius 1 (7 cells). A chosen board gets no new tile, unless the case gives it
// a seeded tile source. A rejected slide gives no state, so a case then plays one valid slide
// and reads the board after it.
// The cases of MER-01 and MER-10 are in `merge-tile-values.test.ts` and
// `start-game-board-size.test.ts` (issue #579). MER-09 has its case in `game-use-cases.test.ts`.

const MERGE = GameId.of('hexa-merge');

const forward = (axis: HexAxis) => Slide.of(axis, SlideSense.forward);
const backward = (axis: HexAxis) => Slide.of(axis, SlideSense.backward);

// The six slides of the hexagon: each axis in each sense.
const EVERY_SLIDE = HexAxis.all.flatMap((axis) => [forward(axis), backward(axis)]);

// The `ApplyMove` of a Merge game that starts from `initial`, with the Merge scoring,
// and the publisher that keeps each event of the game.
// `slide` fails the test when the use case refuses the slide. `refuse` gives the error code,
// and it fails the test when the use case accepts the slide.
function mergeMovesOf(initial: HexMergeState) {
  const publisher = new RecordingPublisher();
  const games = new MemoryGameRepository<MergeTile, HexCoord, Slide<HexAxis>, HexMergeState>();
  games.replace(mergeGame(initial, new MergeScoring<HexCoord, HexAxis>()).engine);
  const applyMove = new ApplyMove(games, publisher);
  const slide = async (move: Slide<HexAxis>) => valueOf(await applyMove.execute({ move }));
  const refuse = async (move: Slide<HexAxis>) => errorOf(await applyMove.execute({ move })).code;
  return { slide, refuse, publisher };
}

// The key of a cell with the value of its tile, as `q,r:value`.
function tileAt([q, r]: readonly [number, number], value: number): string {
  return `${delivered(hexTopology.key(hex(q, r)))}:${value}`;
}

// The tiles of a move result as `q,r:value`, sorted, so a test compares boards by value.
function tilesOf(result: MoveResult<unknown, unknown>): string[] {
  const cells = result.cells as [HexCoord, MergeTile][];
  return cells.map(([c, tile]) => `${delivered(hexTopology.key(c))}:${tileValueOf(tile)}`).sort();
}

// The tiles `[q, r, value]` as `q,r:value`, sorted.
function shown(tiles: readonly (readonly [number, number, number])[]): string[] {
  return tiles.map(([q, r, value]) => tileAt([q, r], value)).sort();
}

// A board of `size` with the tiles `[q, r, value]`.
function boardOf(
  tiles: readonly (readonly [number, number, number])[],
  size: number,
  seed?: number,
  fourChance?: Chance,
): HexMergeState {
  const source = seed === undefined ? undefined : mergeTileSource(Seed.of(seed), fourChance);
  return mergeState(
    tiles.map(([q, r, value]) => [hex(q, r), value]),
    size,
    source,
  );
}

// Whether a move result shows the target tile, as the Merge view delivers it.
function targetReachedIn(result: MoveResult<unknown, unknown>): boolean {
  return mergeViewData(result.payload as MergeView).targetReached;
}

// A slide on each axis of the hexagon of radius 2, from the board `initial`. The tile of 2 and
// the tile of 4 lie on the line of the axis through the center, one cell on each side of it.
// The tile of 8 lies on a parallel line. No two tiles merge, so the slide only moves them.
// Each row gives the tiles after the slide forward and after the slide backward.
const SLIDE_ROWS: [
  string,
  HexAxis,
  (readonly [number, number, number])[],
  (readonly [number, number, number])[],
  (readonly [number, number, number])[],
][] = [
  [
    'q',
    HexAxis.q,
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
    HexAxis.r,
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
    HexAxis.s,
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
    async (_name, axis, initial, afterForward) => {
      const { slide } = mergeMovesOf(boardOf(initial, 3));

      const result = await slide(forward(axis));

      expect(tilesOf(result)).toEqual(shown(afterForward));
    },
  );

  it.each(SLIDE_ROWS)(
    'should_move_every_tile_to_the_edge_when_the_slide_runs_backward_on_each_of_the_3_axes',
    async (_name, axis, initial, _afterForward, afterBackward) => {
      const { slide } = mergeMovesOf(boardOf(initial, 3));

      const result = await slide(backward(axis));

      expect(tilesOf(result)).toEqual(shown(afterBackward));
    },
  );
});

describe('MER-03 two equal tiles that collide merge, and different tiles do not', () => {
  it('should_keep_both_tiles_when_two_different_tiles_collide', async () => {
    const { slide, publisher } = mergeMovesOf(
      boardOf(
        [
          [0, 0, 2],
          [1, 0, 4],
        ],
        3,
      ),
    );

    const result = await slide(forward(HexAxis.q));

    expect(tilesOf(result)).toEqual(
      shown([
        [1, 0, 2],
        [2, 0, 4],
      ]),
    );
    expect(publisher.events).toEqual([]);
    expect(result.score).toEqual(Score.of(0));
  });
});

describe('MER-04 merging starts at the leading edge, and each tile merges once per slide', () => {
  it('should_make_one_pair_and_keep_one_tile_when_3_equal_tiles_line_up', async () => {
    const { slide, publisher } = mergeMovesOf(
      boardOf(
        [
          [-1, 0, 2],
          [0, 0, 2],
          [1, 0, 2],
        ],
        3,
      ),
    );

    const result = await slide(forward(HexAxis.q));

    // The pair next to the leading edge (2, 0) merges. The last tile of 2 stays behind it.
    expect(tilesOf(result)).toEqual(
      shown([
        [1, 0, 2],
        [2, 0, 4],
      ]),
    );
    expect(
      publisher.events.map((event) => tileValueOf(tileMergedDataOf<MergeTile>(event).tile)),
    ).toEqual([4]);
  });

  it('should_make_2_tiles_when_4_equal_tiles_line_up', async () => {
    const { slide, publisher } = mergeMovesOf(
      boardOf(
        [
          [-2, 0, 2],
          [-1, 0, 2],
          [0, 0, 2],
          [1, 0, 2],
        ],
        3,
      ),
    );

    const result = await slide(forward(HexAxis.q));

    // Each tile of 4 merged once in this slide, so the two tiles of 4 do not merge again.
    expect(tilesOf(result)).toEqual(
      shown([
        [1, 0, 4],
        [2, 0, 4],
      ]),
    );
    expect(
      publisher.events.map((event) => tileValueOf(tileMergedDataOf<MergeTile>(event).tile)),
    ).toEqual([4, 4]);
  });
});

describe('MER-05 a slide that does not change the board is rejected', () => {
  it('should_answer_move_rejected_and_add_no_tile_when_a_slide_changes_nothing', async () => {
    // The tile lies on the forward edge of its line, so the slide forward on q changes nothing.
    const board = () => boardOf([[2, 0, 2]], 3, 1);
    const { slide, refuse, publisher } = mergeMovesOf(board());
    const twin = mergeMovesOf(board());

    const code = await refuse(forward(HexAxis.q));
    const next = await slide(backward(HexAxis.q));
    const nextWithNoRejection = await twin.slide(backward(HexAxis.q));

    // The rejected slide drew no tile: the next slide gives the board of a game with no rejection.
    expect(code).toBe('move-rejected');
    expect(publisher.events).toEqual([]);
    expect(tilesOf(next)).toHaveLength(2);
    expect(tilesOf(next)).toEqual(tilesOf(nextWithNoRejection));
  });
});

// A hexagon of radius 1. The slide forward on q merges the two tiles of 8 of the line r = 0
// into a tile of 16 on (0, 0), and it empties the cell (-1, 0). The other lines are packed already.
// So the slide leaves one empty cell, and the new tile of 2 or 4 fills the board.
// No two neighbors hold equal tiles after it, so no slide changes the board.
const ONE_CELL_LEFT_AND_NO_MERGE = [
  [-1, 0, 8],
  [0, 0, 8],
  [1, 0, 32],
  [0, -1, 64],
  [1, -1, 128],
  [-1, 1, 256],
  [0, 1, 512],
] as const;

describe('MER-06 after each valid slide, one new tile appears in a random empty cell', () => {
  it('should_fill_the_only_empty_cell_when_a_slide_leaves_one_empty_cell', async () => {
    const { slide } = mergeMovesOf(boardOf(ONE_CELL_LEFT_AND_NO_MERGE, 2, 1));

    const result = await slide(forward(HexAxis.q));

    const others = shown([
      [0, 0, 16],
      [1, 0, 32],
      [0, -1, 64],
      [1, -1, 128],
      [-1, 1, 256],
      [0, 1, 512],
    ]);
    expect(result.freeSpaces).toEqual([]);
    expect(tilesOf(result).filter((tile) => !others.includes(tile))).toEqual([
      expect.stringMatching(/^-1,0:(2|4)$/),
    ]);
  });
});

// The draw of a seeded tile source that picks 2 or 4 for its first new tile. The source reads
// the draw of the cell first and this draw second (`mergeTileSource()`), from the generator
// of its seed.
function chanceDrawOf(seed: number): number {
  const random = Mulberry32Random.from(Seed.of(seed));
  random.next();
  return delivered(random.next());
}

// The seed 47 draws 0.0963... for the value of its first new tile: just below the limit 0.1.
const SEED_BELOW_THE_LIMIT = 47;

// The values of the new tile after a slide forward on q of one tile of 2 on (0, 0):
// every tile of the result except the slid tile on (1, 0).
async function newTileAfterOneSlide(fourChance?: Chance): Promise<string[]> {
  const { slide } = mergeMovesOf(boardOf([[0, 0, 2]], 2, SEED_BELOW_THE_LIMIT, fourChance));
  const result = await slide(forward(HexAxis.q));
  return tilesOf(result)
    .filter((tile) => tile !== tileAt([1, 0], 2))
    .map((tile) => tile.split(':')[1] as string);
}

describe('MER-07 the new tile is a 4 with probability 0.1 and a 2 otherwise', () => {
  it('should_add_a_4_when_the_chance_draw_is_below_the_limit', async () => {
    expect(chanceDrawOf(SEED_BELOW_THE_LIMIT)).toBeLessThan(0.1);

    // The source takes the chance of a 4 of the game, 0.1.
    expect(await newTileAfterOneSlide()).toEqual(['4']);
  });

  it('should_add_a_2_when_the_chance_draw_is_at_the_limit', async () => {
    // The chance of a 4 is the draw itself, so the draw falls exactly on the limit.
    const limit = Chance.of(chanceDrawOf(SEED_BELOW_THE_LIMIT));

    expect(await newTileAfterOneSlide(limit)).toEqual(['2']);
  });
});

// What a new Merge game of a factory that picks the seed `seed` shows: the tiles of the start
// and the answer of each slide of the hexagon, twice in a row.
async function playEverySlide(seed: number): Promise<(string[] | string)[]> {
  const { startGame, applyMove } = gameUseCases(mergeFactory(seed));
  const answers: (string[] | string)[] = [tilesOf(valueOf(await startGame.execute({})))];
  for (const move of [...EVERY_SLIDE, ...EVERY_SLIDE]) {
    const result = await applyMove.execute({ move });
    answers.push(result.ok ? tilesOf(result.value) : result.error.code);
  }
  return answers;
}

describe('MER-08 the new tiles repeat with the same seed', () => {
  it('should_give_the_same_new_tiles_when_two_merge_games_start_with_the_same_seed', async () => {
    const first = await playEverySlide(7);
    const second = await playEverySlide(7);
    const other = await playEverySlide(8);

    expect(first.filter((answer) => Array.isArray(answer)).length).toBeGreaterThan(4);
    expect(second).toEqual(first);
    expect(other).not.toEqual(first);
  });
});

describe('MER-11 the game ends when no slide changes the board, after the new tile', () => {
  it('should_answer_game_over_when_no_slide_changes_the_board_after_the_new_tile', async () => {
    const { slide, publisher } = mergeMovesOf(boardOf(ONE_CELL_LEFT_AND_NO_MERGE, 2, 1));

    const result = await slide(forward(HexAxis.q));

    const ended = gameEndedEventsIn(publisher.events);
    expect(result.freeSpaces).toEqual([]);
    expect(result.outcome).toBe(Outcome.gameOver);
    expect(ended).toHaveLength(1);
    expect(dataOf(ended[0]).outcome).toBe(Outcome.gameOver);
  });

  it('should_keep_playing_when_the_board_is_full_and_one_merge_is_possible', async () => {
    // The tile of 16 on (0, -1) is the neighbor on the axis r of the tile of 16 that the slide
    // makes on (0, 0), so a slide on r still merges them.
    const { slide, publisher } = mergeMovesOf(
      boardOf(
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
      ),
    );

    const result = await slide(forward(HexAxis.q));

    expect(result.freeSpaces).toEqual([]);
    expect(result.outcome).toBe(Outcome.playing);
    expect(gameEndedEventsIn(publisher.events)).toEqual([]);
  });
});

describe('MER-12 making the target tile marks the target as reached, and the game goes on', () => {
  it('should_mark_the_target_reached_and_keep_playing_when_a_slide_makes_the_target_tile', async () => {
    // The board keeps the target 2048.
    const { slide, publisher } = mergeMovesOf(
      boardOf(
        [
          [0, 0, 1024],
          [1, 0, 1024],
        ],
        3,
      ),
    );

    const made = await slide(forward(HexAxis.q));
    const next = await slide(backward(HexAxis.q));

    expect([tilesOf(made), targetReachedIn(made), made.outcome]).toEqual([
      [tileAt([2, 0], 2048)],
      true,
      Outcome.playing,
    ]);
    expect([tilesOf(next), targetReachedIn(next), next.outcome]).toEqual([
      [tileAt([-2, 0], 2048)],
      true,
      Outcome.playing,
    ]);
    expect(gameEndedEventsIn(publisher.events)).toEqual([]);
  });
});

// The variant factory of Hexa Merge that the composition root registers on the hexagon.
function registeredMergeFactory(): MergeFactory<HexCoord> {
  const root = new CompositionRoot({ clock: new ManualClock(), logger: new RecordingLogger() });
  const factory = root
    .registry()
    .gameOf(MERGE)
    .withFactory({ use: (_gameId, variant) => variant as unknown });
  if (!(factory instanceof MergeFactory)) throw new Error('The root registers no MergeFactory.');
  return factory as MergeFactory<HexCoord>;
}

describe('MER-14 the target of the registered game is 2048', () => {
  it('should_mark_the_target_reached_only_at_2048_when_the_registered_merge_game_is_played', async () => {
    // The first state of the registered factory keeps the registered target. It takes back the
    // photo of a chosen board of the same size, which keeps the tiles and no new tile.
    const state = registeredMergeFactory().createInitialState(
      MATCH_ID,
      STATE_ID,
      BOARD_ID,
    ) as unknown as HexMergeState;
    const chosen = boardOf(
      [
        [-2, 0, 1024],
        [0, 0, 512],
        [1, 0, 512],
      ],
      3,
    );
    state.restore(chosen.snapshot() as MergeSnapshot<MergeTile, HexCoord, HexAxis>);
    const { slide } = mergeMovesOf(state);

    const at1024 = await slide(forward(HexAxis.q));
    const at2048 = await slide(forward(HexAxis.q));

    expect([tilesOf(at1024), targetReachedIn(at1024)]).toEqual([
      shown([
        [1, 0, 1024],
        [2, 0, 1024],
      ]),
      false,
    ]);
    expect([tilesOf(at2048), targetReachedIn(at2048)]).toEqual([[tileAt([2, 0], 2048)], true]);
  });
});

describe('MER-15 the score adds the value of each tile that a merge makes', () => {
  it('should_add_the_value_of_the_new_tile_to_the_score_when_a_slide_makes_1_merge', async () => {
    // A seeded source adds a new tile after the slide, and that tile adds no points.
    const { slide } = mergeMovesOf(
      boardOf(
        [
          [0, 0, 8],
          [1, 0, 8],
        ],
        3,
        1,
      ),
    );

    const result = await slide(forward(HexAxis.q));

    expect(tilesOf(result)).toHaveLength(2);
    expect(result.score).toEqual(Score.of(16));
  });

  it('should_add_both_values_when_a_slide_makes_2_merges', async () => {
    const { slide } = mergeMovesOf(
      boardOf(
        [
          [0, 0, 8],
          [1, 0, 8],
          [-1, 1, 2],
          [0, 1, 2],
        ],
        3,
        1,
      ),
    );

    const result = await slide(forward(HexAxis.q));

    // The tile of 16 on the line r = 0 and the tile of 4 on the line r = 1.
    expect(tilesOf(result)).toHaveLength(3);
    expect(result.score).toEqual(Score.of(16 + 4));
  });
});
