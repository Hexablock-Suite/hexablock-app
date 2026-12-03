/** @jest-environment node */
import { ApplyMove } from '../../src/application/game/apply-move';
import type { MoveResult } from '../../src/application/game/move-result';
import { HexAxis, type HexCoord, hex } from '../../src/domain/engine/geometry/hex-topology';
import { GameId } from '../../src/domain/shared/game-id';
import type { MergeTile } from '../../src/domain/variants/hexa-merge/merge-tile';
import { MergeScoring } from '../../src/domain/variants/hexa-merge/merge-scoring';
import { Slide, SlideSense } from '../../src/domain/variants/hexa-merge/slide';
import { CompositionRoot } from '../../src/infrastructure/composition-root';
import { MemoryGameRepository, valueOf } from '../support/application/game-use-cases';
import { RecordingLogger } from '../support/application/recording-logger';
import { RecordingPublisher } from '../support/application/recording-publisher';
import { ManualClock } from '../support/engine/manual-clock';
import {
  type HexMergeState,
  mergeGame,
  mergeState,
  valueOf as tileValueOf,
} from '../support/variants/hexa-merge/merge-game';

// Issue #579, case R6: the values of the Merge tiles (MER-01). A new tile is a 2 or a 4,
// and two equal tiles merge into one tile of double value.

const MERGE = GameId.of('hexa-merge');
// Each start through the root draws a new seed, so 30 starts give 60 first tiles.
const STARTS = 30;

// The values of the tiles of an answer, in the order of its cells.
function tileValues(result: MoveResult<unknown, unknown>): number[] {
  return result.cells.map(([, tile]) => tileValueOf(tile as MergeTile));
}

describe('Merge tile values in the game use cases', () => {
  // The first board holds two tiles (D23). Across the starts both values appear.
  it('should_start_with_tiles_of_2_or_4_when_a_merge_game_starts', async () => {
    const root = new CompositionRoot({ clock: new ManualClock(), logger: new RecordingLogger() });
    const { startGame } = root.gameUseCases(MERGE);
    const starts: number[][] = [];

    for (let start = 0; start < STARTS; start += 1) {
      starts.push(tileValues(valueOf(await startGame.execute({}))));
    }

    expect(starts.every((values) => values.length === 2)).toBe(true);
    expect([...new Set(starts.flat())].sort()).toEqual([2, 4]);
  });

  // Two tiles of 2 lie on the axis q of a hexagon of radius 1, and no new tile appears.
  // The slide forward on q packs them at its leading edge (1, 0).
  it('should_make_a_tile_of_double_value_when_two_equal_tiles_merge', async () => {
    const games = new MemoryGameRepository<MergeTile, HexCoord, Slide<HexAxis>, HexMergeState>();
    const { engine } = mergeGame(
      mergeState([
        [hex(0, 0), 2],
        [hex(1, 0), 2],
      ]),
      new MergeScoring<HexCoord, HexAxis>(),
    );
    games.replace(engine);
    const applyMove = new ApplyMove(games, new RecordingPublisher());

    const slid = valueOf(
      await applyMove.execute({ move: Slide.of(HexAxis.q, SlideSense.forward) }),
    );

    expect(slid.cells.map(([at, tile]) => [at.equals(hex(1, 0)), tileValueOf(tile)])).toEqual([
      [true, 4],
    ]);
  });
});
