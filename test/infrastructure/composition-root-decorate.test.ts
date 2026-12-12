/** @jest-environment node */

import fit01 from '../../src/adapters/levels/fit/fit-01.json';
import type { AccountApi } from '../../src/adapters/api/account-api';
import type { LeaderboardApi } from '../../src/adapters/api/leaderboard-api';
import type { LevelsApi } from '../../src/adapters/api/levels-api';
import type { ProgressApi } from '../../src/adapters/api/progress-api';
import type { Clock } from '../../src/domain/engine/turn/clock';
import { ClockReading } from '../../src/domain/engine/turn/clock-reading';
import { LevelId } from '../../src/domain/progress/level-id';
import { LevelStatus } from '../../src/domain/progress/level-status';
import { ElapsedTime } from '../../src/domain/shared/elapsed-time';
import { GameId } from '../../src/domain/shared/game-id';
import { TopologyId } from '../../src/domain/shared/topology-id';
import { CompositionRoot } from '../../src/infrastructure/composition-root';
import { InMemoryKeyValueStore } from '../support/adapters/in-memory-key-value-store';
import { InMemorySecretStore } from '../support/adapters/in-memory-secret-store';
import { valueOf } from '../support/application/game-use-cases';
import { RecordingLogger } from '../support/application/recording-logger';
import { delivered } from '../support/engine/value-receiver';
import { ManualClock } from '../support/engine/manual-clock';
import { rootWithLevels } from '../support/infrastructure/root-with-levels';
import { LevelFileMother } from '../support/mothers/level-file-mother';
import { ProgressMother } from '../support/mothers/progress-mother';

// Issue #323: the composition root gives every use case its aspects through one `decorate()`,
// and it builds one `LocalProgressRepository` for every consumer of the saved progress.
// Each test enters through the public operations of the root.

const LINES = GameId.of('hexa-lines');
const FIT = GameId.of('hexa-fit');
const ADA = '0b6f6a4e-1c2d-4e5f-8a9b-0c1d2e3f4a5b';
const CREDENTIALS = { username: 'ada', password: 'correct horse battery' };

// A clock that moves 7 ms forward at each reading.
class SteppingClock implements Clock {
  private ms = 1_000_000;

  now(): ClockReading {
    this.ms += 7;
    return ClockReading.of(this.ms);
  }
}

// A backend that signs Ada in, syncs every progress and answers every board.
function backendOf() {
  const api: AccountApi & ProgressApi & LeaderboardApi & LevelsApi = {
    getLevels: () => Promise.resolve({ levels: [] }),
    signUp: () => Promise.resolve(),
    signIn: () => Promise.resolve({ accessToken: 'token-of-ada' }),
    currentUser: () => Promise.resolve({ userId: ADA }),
    syncProgress: (_token, body) =>
      Promise.resolve({ gameId: body.gameId, highScore: null, updatedAt: '', results: [] }),
    globalLeaderboard: (_token, gameId) =>
      Promise.resolve({ gameId, highScores: [], standings: [] }),
    levelLeaderboard: (_token, gameId, levelId) =>
      Promise.resolve({ gameId, levelId, entries: [] }),
  };
  return api;
}

// The id and the status of each level of Hexa Fit on `figure` that is completed in `root`.
async function completedFitLevels(root: CompositionRoot, figure: TopologyId): Promise<string[]> {
  const { levels } = valueOf(await root.listLevels().execute({ gameId: FIT, figure }));
  return levels
    .filter(({ status }) => status.equals(LevelStatus.completed))
    .map(({ levelId }) => String(delivered(levelId)));
}

describe('CompositionRoot decorate', () => {
  // Decision 69 of classes.md: each use case of the root has `LoggingAspect` as its outer aspect.
  // So every use case that the root builds leaves its own entry in the log.
  // The root builds `LoggingAspect` only inside `decorate()`, so each name proves one decorated use case.
  it('should_log_every_use_case_of_the_root_under_its_own_name_when_the_root_has_every_driver', async () => {
    const logger = new RecordingLogger();
    const root = new CompositionRoot({
      clock: new ManualClock(),
      logger,
      store: new InMemoryKeyValueStore(),
      api: backendOf(),
      secrets: new InMemorySecretStore(),
    });
    const {
      startGame,
      applyMove,
      undoMove,
      redoMove,
      pauseGame,
      resumeGame,
      readPlayTime,
      previewMove,
      saveProgress,
    } = root.gameUseCases(FIT);

    await startGame.execute({ levelId: LevelId.of(fit01.levelId) });
    await applyMove.execute({ move: undefined });
    await undoMove.execute({});
    await redoMove.execute({});
    await pauseGame.execute({});
    await resumeGame.execute({});
    await readPlayTime.execute({});
    await previewMove.execute({ moves: [undefined] });
    await saveProgress().execute(ProgressMother.levelResult(FIT, fit01.levelId, 3, 1_000));
    await root.listLevels().execute({ gameId: FIT, figure: TopologyId.hex });
    await root.countStars().execute({ gameIds: [FIT], figure: TopologyId.hex });
    await root.loadProgress().execute({ gameId: FIT });
    await root.listAchievements().execute({});
    await root.accountPresenter().onRegister(CREDENTIALS);
    await root.accountPresenter().onLogin(CREDENTIALS);
    await root.accountPresenter().onOpen();
    await root.leaderboardPresenter(LINES).onOpen();
    await root.leaderboardPresenter(FIT, LevelId.of(fit01.levelId)).onOpen();
    await root.accountPresenter().onSignOut();

    expect([...new Set(logger.entries.map((entry) => entry.useCase))]).toEqual([
      'StartGame',
      'ApplyMove',
      'UndoMove',
      'RedoMove',
      'PauseGame',
      'ResumeGame',
      'ReadPlayTime',
      'PreviewMove',
      'SaveProgress',
      'ListLevels',
      'CountStars',
      'LoadProgress',
      'ListAchievements',
      'Register',
      'SyncProgress',
      'Login',
      'LoadAccount',
      'GetGlobalLeaderboard',
      'GetLevelLeaderboard',
      'SignOut',
    ]);
  });

  // The root builds one `LocalProgressRepository` and gives it to every consumer of the saved progress.
  // `SaveProgress` of Hexa Fit on two figures writes one progress of the game at the same time.
  // The one repository runs the two writes in one queue, so the progress keeps both results.
  // `ListLevels` reads that same progress on each figure.
  // The levels are invented, so a change of a bundled level changes nothing here.
  it('should_let_list_levels_see_both_results_when_save_progress_of_two_figures_runs_at_once', async () => {
    const root = await rootWithLevels(
      [LevelFileMother.invented('fit-01'), LevelFileMother.invented('fit-square-01')],
      { store: new InMemoryKeyValueStore() },
    );
    const onHexagon = root.gameUseCases(FIT, TopologyId.hex);
    const onSquare = root.gameUseCases(FIT, TopologyId.square);
    valueOf(await onHexagon.startGame.execute({ levelId: LevelId.of('fit-01') }));
    valueOf(await onSquare.startGame.execute({ levelId: LevelId.of('fit-square-01') }));

    const saved = await Promise.all([
      onHexagon.saveProgress().execute(ProgressMother.levelResult(FIT, 'fit-01', 3, 1_000)),
      onSquare.saveProgress().execute(ProgressMother.levelResult(FIT, 'fit-square-01', 3, 1_000)),
    ]);

    saved.forEach(valueOf);
    expect([
      await completedFitLevels(root, TopologyId.hex),
      await completedFitLevels(root, TopologyId.square),
    ]).toEqual([['fit-01'], ['fit-square-01']]);
  });

  it('should_log_each_use_case_under_its_own_name_when_the_root_decorates_it', async () => {
    const logger = new RecordingLogger();
    const root = new CompositionRoot({
      clock: new ManualClock(),
      logger,
      store: new InMemoryKeyValueStore(),
    });
    const { startGame, applyMove, undoMove, redoMove } = root.gameUseCases(GameId.of('hexa-lines'));

    await applyMove.execute({ move: undefined });
    await startGame.execute({});
    await undoMove.execute({});
    await redoMove.execute({});
    await root.listAchievements().execute({});
    await root.loadProgress().execute({ gameId: GameId.of('hexa-lines') });
    await root.listLevels().execute({ gameId: GameId.of('hexa-fit'), figure: TopologyId.hex });

    expect(logger.entries.map((entry) => [entry.useCase, entry.outcome])).toEqual([
      ['ApplyMove', 'failure'],
      ['StartGame', 'success'],
      ['UndoMove', 'failure'],
      ['RedoMove', 'failure'],
      ['ListAchievements', 'success'],
      ['LoadProgress', 'success'],
      ['ListLevels', 'success'],
    ]);
  });

  // The root gives `LoggingAspect` the clock of its drivers (issue #343).
  // `LoadProgress` reads no clock, so the aspect reads it twice: one step of 7 ms.
  it('should_log_the_duration_from_the_clock_of_its_drivers_when_the_root_decorates_a_use_case', async () => {
    const logger = new RecordingLogger();
    const root = new CompositionRoot({
      clock: new SteppingClock(),
      logger,
      store: new InMemoryKeyValueStore(),
    });

    await root.loadProgress().execute({ gameId: GameId.of('hexa-lines') });

    expect(logger.entries).toHaveLength(1);
    expect(logger.entries[0].useCase).toBe('LoadProgress');
    expect(logger.entries[0].elapsedMs?.equals(ElapsedTime.ofMs(7))).toBe(true);
  });
});
