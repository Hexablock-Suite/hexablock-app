/** @jest-environment node */
import { LocalProgressRepository } from '../../src/adapters/local-progress-repository';
import fit01 from '../../src/adapters/levels/fit/fit-01.json';
import fit02 from '../../src/adapters/levels/fit/fit-02.json';
import type { MoveResult } from '../../src/application/game/move-result';
import type { Result } from '../../src/application/result';
import type { AchievementSummary } from '../../src/application/achievements/list-achievements';
import { GameId } from '../../src/domain/shared/game-id';
import type { GeometryFactory } from '../../src/domain/engine/geometry/geometry-factory';
import { LevelId } from '../../src/domain/progress/level-id';
import { Moves } from '../../src/domain/shared/moves';
import { Outcome } from '../../src/domain/engine/events/outcome';
import { GameResult } from '../../src/domain/progress/progress-model';
import { Turns } from '../../src/domain/engine/geometry/turns';
import { FitFactory } from '../../src/domain/variants/hexa-fit/fit-factory';
import { FitLevelBuilder } from '../../src/domain/variants/hexa-fit/fit-level-builder';
import { PlaceFitPiece } from '../../src/domain/variants/hexa-fit/fit-move';
import { PieceId } from '../../src/domain/variants/hexa-fit/piece-id';
import { CompositionRoot } from '../../src/infrastructure/composition-root';
import { InMemoryKeyValueStore } from '../support/adapters/in-memory-key-value-store';
import { gameUseCases, valueOf } from '../support/application/game-use-cases';
import { RecordingLogger } from '../support/application/recording-logger';
import { withGeometryOf } from '../support/engine/geometry-of';
import { ManualClock } from '../support/engine/manual-clock';
import { saveProgressOver } from '../support/testing-api/wiring/progress-wiring';
import { levelDefinitionOf } from '../../src/adapters/level-file-section';
import { FitSectionReader } from '../../src/adapters/fit-section-reader';

// Issue #188: the composition root lists the achievements of the player over the saved progress
// of the device. The tests give the root an in-memory `KeyValueStore` in place of the device.

const FIT = GameId.of('hexa-fit');

// The achievements of issue #188, in the order of the screen.
const SEVEN = [
  'lines-combo',
  'merge-256',
  'merge-2048',
  'fit-3',
  'sort-3',
  'fit-all',
  'sort-goals',
];

type FitFile = typeof fit01;

// The ids of the completed achievements of a success, or the code of a failure.
function completedOf(result: Result<AchievementSummary[]>): string[] | string {
  return result.ok
    ? result.value.filter(({ completed }) => completed).map(({ id }) => id)
    : result.error.code;
}

// The place move of each witness entry of a bundled Fit level: the piece turns,
// and then it moves by `at`.
function witnessMoves<TCoord>(
  file: FitFile,
  geometry: GeometryFactory<TCoord>,
): PlaceFitPiece<TCoord>[] {
  return file.section.witness.map(
    (entry) =>
      new PlaceFitPiece(
        PieceId.of(entry.piece),
        Turns.of(entry.rotation),
        geometry.createCoord(entry.at),
      ),
  );
}

// Plays the bundled Fit level of `file` to its end through `StartGame` and `ApplyMove`, with the
// moves of its witness. Then it saves the result through `SaveProgress` over the local progress
// of `store`, as the victory screen of #180 does. A witness that does not win the level throws.
// The level plays on the geometry of the figure that its `topology` names (#354).
async function playAndSave(file: FitFile, store: InMemoryKeyValueStore): Promise<void> {
  return withGeometryOf(file.topology, { use: (geometry) => playAndSaveOn(geometry, file, store) });
}

async function playAndSaveOn<TCoord>(
  geometry: GeometryFactory<TCoord>,
  file: FitFile,
  store: InMemoryKeyValueStore,
): Promise<void> {
  const level = levelDefinitionOf(file).buildWith(
    new FitLevelBuilder(geometry),
    new FitSectionReader(geometry),
  );
  const factory = new FitFactory(geometry, level, new ManualClock());
  const { startGame, applyMove } = gameUseCases(factory);
  valueOf(await startGame.execute({}));
  let last: MoveResult<unknown, TCoord> | undefined;
  for (const move of witnessMoves(file, geometry)) {
    last = valueOf(await applyMove.execute({ move }));
  }
  if (last?.outcome.equals(Outcome.victory) !== true) {
    throw new RangeError(`The witness does not win ${file.levelId}.`);
  }
  const save = saveProgressOver(
    new LocalProgressRepository(store),
    factory.createProgressModel(),
    FIT,
  );
  valueOf(
    await save.execute(
      GameResult.of({
        gameId: FIT,
        score: last.score,
        moves: Moves.of(file.section.witness.length),
        levelId: LevelId.of(file.levelId),
        elapsedMs: last.elapsedMs,
      }),
    ),
  );
}

function rootOver(store: InMemoryKeyValueStore): CompositionRoot {
  return new CompositionRoot({
    clock: new ManualClock(),
    logger: new RecordingLogger(),
    store,
  });
}

describe('CompositionRoot achievements', () => {
  // The screen lists each achievement of the issue. With no saved progress none is completed.
  it('should_list_the_seven_achievements_in_progress_when_no_progress_is_saved', async () => {
    const result = await rootOver(new InMemoryKeyValueStore()).listAchievements().execute({});

    expect(valueOf(result).map(({ id, completed }) => [id, completed])).toEqual(
      SEVEN.map((id) => [id, false]),
    );
  });

  // Two won levels are not three: the achievement stays in progress.
  it('should_keep_win_3_fit_levels_in_progress_when_two_fit_levels_are_won', async () => {
    const store = new InMemoryKeyValueStore();

    for (const file of [fit01, fit02]) await playAndSave(file, store);
    const result = await rootOver(store).listAchievements().execute({});

    expect(completedOf(result)).toEqual([]);
  });
});
