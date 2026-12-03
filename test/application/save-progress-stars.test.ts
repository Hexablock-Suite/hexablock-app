/** @jest-environment node */
import { BundledLevelRepository } from '../../src/adapters/bundled-level-repository';
import { LocalProgressRepository } from '../../src/adapters/local-progress-repository';
import fit01 from '../../src/adapters/levels/fit/fit-01.json';
import sort01 from '../../src/adapters/levels/sort/sort-01.json';
import { ListLevels } from '../../src/application/levels/list-levels';
import { SaveProgress } from '../../src/application/progress/save-progress';
import { HexGeometry } from '../../src/domain/engine/geometry/hex-geometry';
import { LevelDefinition } from '../../src/domain/progress/level-definition';
import { LevelId } from '../../src/domain/progress/level-id';
import { GameResult, type IProgressModel } from '../../src/domain/progress/progress-model';
import { ElapsedTime } from '../../src/domain/shared/elapsed-time';
import { GameId } from '../../src/domain/shared/game-id';
import { Moves } from '../../src/domain/shared/moves';
import { Score } from '../../src/domain/shared/score';
import { TopologyId } from '../../src/domain/shared/topology-id';
import { fitLevelVariant } from '../../src/domain/variants/hexa-fit/fit-level-variant';
import { sortLevelVariant } from '../../src/domain/variants/hexa-sort/sort-level-variant';
import { InMemoryKeyValueStore } from '../support/adapters/in-memory-key-value-store';
import { valueOf } from '../support/application/game-use-cases';
import { ManualClock } from '../support/engine/manual-clock';
import { seededRandom } from '../support/engine/step-random';
import { delivered } from '../support/engine/value-receiver';
import { fitLevelFile } from '../support/variants/hexa-fit/fit-level-file';

// Issue #579, case R7: the stars that `SaveProgress` stores for a won level (STA-01) and the
// limits of a star (STA-02 for Fit, STA-03 for Sort). Each save takes the progress model that
// the variant factory of the level gives, as the composition root does, and the real local
// repository on a store in memory. `ListLevels` reads the stored stars back over the bundled
// levels of the hexagon (#519: `LoadProgress` gives no stars).

const FIT = GameId.of('hexa-fit');
const SORT = GameId.of('hexa-sort');
const geometry = new HexGeometry();

type LevelFile = Parameters<typeof LevelDefinition.of>[0];

// The progress model of the Fit level `file`.
const fitModelOf = (file: LevelFile): IProgressModel =>
  fitLevelVariant(geometry, new ManualClock())
    .factoryOf(LevelDefinition.of(file))
    .createProgressModel();

// The progress model of the Sort level `file`.
const sortModelOf = (file: LevelFile): IProgressModel =>
  sortLevelVariant(geometry, seededRandom(1), new ManualClock())
    .factoryOf(LevelDefinition.of(file))
    .createProgressModel();

// Saves the won play of the level `levelId` of `gameId` with `model`, and gives the stars that
// the stored progress keeps for that level.
async function storedStars(
  gameId: GameId,
  model: IProgressModel,
  play: { levelId: string; moves: number; elapsedMs?: number },
): Promise<number | undefined> {
  const repository = new LocalProgressRepository(new InMemoryKeyValueStore());
  const levelId = LevelId.of(play.levelId);
  const result = GameResult.of({
    gameId,
    score: Score.of(0),
    moves: Moves.of(play.moves),
    levelId,
    ...(play.elapsedMs === undefined ? {} : { elapsedMs: ElapsedTime.ofMs(play.elapsedMs) }),
  });

  valueOf(await new SaveProgress(repository, model, gameId).execute(result));

  const listed = valueOf(
    await new ListLevels(new BundledLevelRepository(), repository).execute({
      gameId,
      figure: TopologyId.hex,
    }),
  );
  const stars = listed.levels.find((summary) => summary.levelId.equals(levelId))?.stars;
  return stars === undefined ? undefined : delivered(stars);
}

describe('SaveProgress of a won level', () => {
  // The stars are cumulative: the first star needs 4 moves, the second 12 moves.
  // A play of 8 moves meets the second threshold only, so it wins no star.
  it('should_store_0_stars_when_the_play_meets_the_second_threshold_and_misses_the_first', async () => {
    const file = fitLevelFile();
    const level = {
      ...file,
      section: {
        ...file.section,
        stars: [
          { maxMoves: 4, maxElapsedMs: 120000 },
          { maxMoves: 12, maxElapsedMs: 120000 },
        ],
      },
    };

    const stars = await storedStars(FIT, fitModelOf(level), {
      levelId: 'fit-01',
      moves: 8,
      elapsedMs: 1000,
    });

    expect(stars).toBe(0);
  });

  // The first star of `fit-01` needs 12 moves and 120000 ms. The play keeps within the moves.
  it('should_not_give_the_star_when_the_fit_time_is_1_ms_over_the_limit', async () => {
    const stars = await storedStars(FIT, fitModelOf(fit01), {
      levelId: 'fit-01',
      moves: 3,
      elapsedMs: 120001,
    });

    expect(stars).toBe(0);
  });

  // The first star of `sort-01` needs 40 moves, the second 30.
  it('should_give_the_star_when_a_sort_play_uses_exactly_the_move_limit', async () => {
    const stars = await storedStars(SORT, sortModelOf(sort01), { levelId: 'sort-01', moves: 40 });

    expect(stars).toBe(1);
  });

  it('should_not_give_the_star_when_a_sort_play_uses_1_move_over_the_limit', async () => {
    const stars = await storedStars(SORT, sortModelOf(sort01), { levelId: 'sort-01', moves: 41 });

    expect(stars).toBe(0);
  });
});
