import { CompositionRoot, type RootDrivers } from '../../../src/infrastructure/composition-root';
import type { registeredGames } from '../../../src/infrastructure/registered-games';
import {
  AnsweringLevelsApi,
  backendWithLevels,
  flushPromises,
} from '../adapters/levels-api-double';
import { RecordingLogger } from '../application/recording-logger';
import type { LevelData } from '../contracts/level-repository-contract';
import { ManualClock } from '../engine/manual-clock';
import { LevelFileMother } from '../mothers/level-file-mother';

// A root that plays the level files `files` in place of the bundled copies of the same levels
// (#863). The backend of the root answers the files with a version above the bundled ones, and the
// answer has arrived when the promise resolves. The bundled levels with other ids stay.
export async function rootWithLevels(
  files: readonly LevelData[],
  drivers: Partial<Omit<RootDrivers, 'api'>> = {},
  gamesOf?: typeof registeredGames,
): Promise<CompositionRoot> {
  const levels = new AnsweringLevelsApi(files.map(LevelFileMother.newerThanBundled));
  const root = new CompositionRoot(
    {
      clock: new ManualClock(),
      logger: new RecordingLogger(),
      ...drivers,
      api: backendWithLevels(levels),
    },
    gamesOf,
  );
  await flushPromises();
  return root;
}
