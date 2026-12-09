import { LocalAchievementCounterRepository } from '../../../../src/adapters/local-achievement-counter-repository';
import type { Achievement } from '../../../../src/application/achievements/achievement';
import { ListAchievements } from '../../../../src/application/achievements/list-achievements';
import { SessionAspect } from '../../../../src/application/aspects/session-aspect';
import { CountStars } from '../../../../src/application/levels/count-stars';
import { ListLevels } from '../../../../src/application/levels/list-levels';
import type { AchievementCounterRepository } from '../../../../src/application/ports/achievement-counter-repository';
import type { AnonymousCounters } from '../../../../src/application/ports/anonymous-counters';
import type { AnonymousProgress } from '../../../../src/application/ports/anonymous-progress';
import type { PlayedCopies } from '../../../../src/application/ports/game-repository';
import type { LevelRepository } from '../../../../src/application/ports/level-repository';
import type { ProgressGateway } from '../../../../src/application/ports/progress-gateway';
import type { ProgressRepository } from '../../../../src/application/ports/progress-repository';
import type { SessionStore } from '../../../../src/application/ports/session-store';
import type { DeviceSavedGames } from '../../../../src/application/ports/saved-game';
import { AnonymousAdoption } from '../../../../src/application/progress/anonymous-adoption';
import { LoadProgress } from '../../../../src/application/progress/load-progress';
import { SaveProgress } from '../../../../src/application/progress/save-progress';
import { SyncProgress } from '../../../../src/application/progress/sync-progress';
import type { IProgressModel } from '../../../../src/domain/progress/progress-model';
import type { GameId } from '../../../../src/domain/shared/game-id';
import { InMemoryKeyValueStore } from '../../adapters/in-memory-key-value-store';

// The one place of test/ that constructs the use cases of the progress and the levels, and
// `ListAchievements` (issue #495). A new constructor argument changes this file only.

export interface SyncParts {
  readonly sessions: SessionStore;
  readonly progress: ProgressRepository & AnonymousProgress;
  readonly gateway: ProgressGateway;
}

export function syncProgressOver({ sessions, progress, gateway }: SyncParts): SyncProgress {
  return new SyncProgress(sessions, progress, progress, gateway);
}

// `SyncProgress` with its `SessionAspect`, as the composition root builds it.
export function wrappedSyncProgressOver(parts: SyncParts) {
  return new SessionAspect(syncProgressOver(parts), parts.sessions, 'optional');
}

// `SaveProgress` over the played copies of a game repository, as the composition root builds it.
export function saveProgressOfRunningGame(
  progress: ProgressRepository,
  games: PlayedCopies,
  gameId: GameId,
): SaveProgress {
  return new SaveProgress(progress, games, gameId);
}

// `SaveProgress` of results whose played copy holds the progress model `model`. The double of
// the played copies gives it for every level, so a case saves a result with no start.
export function saveProgressOver(
  progress: ProgressRepository,
  model: IProgressModel,
  gameId: GameId,
): SaveProgress {
  return saveProgressOfRunningGame(
    progress,
    { playedCopyOf: () => ({ progressModel: model }) },
    gameId,
  );
}

// `AnonymousAdoption` of one repository in its two roles and the games `gameIds`, as the composition
// root builds it (#565). A device with no saved game is the default (#532).
export function adoptionOver(
  progress: ProgressRepository & AnonymousProgress,
  gameIds: readonly GameId[],
  counters: AnonymousCounters = new LocalAchievementCounterRepository(new InMemoryKeyValueStore()),
  savedGames: DeviceSavedGames = { all: () => [] },
): AnonymousAdoption {
  return new AnonymousAdoption(progress, progress, counters, gameIds, savedGames);
}

export function loadProgressOver(progress: ProgressRepository): LoadProgress {
  return new LoadProgress(progress);
}

export function listLevelsOver(levels: LevelRepository, progress: ProgressRepository): ListLevels {
  return new ListLevels(levels, progress);
}

// `CountStars` over a `ListLevels` of the same repositories, as the composition root builds it.
export function countStarsOver(levels: LevelRepository, progress: ProgressRepository): CountStars {
  return new CountStars(listLevelsOver(levels, progress));
}

export function listAchievementsOver(
  levels: LevelRepository,
  progress: ProgressRepository,
  counters: AchievementCounterRepository,
  achievements: readonly Achievement[],
): ListAchievements {
  return new ListAchievements(levels, progress, counters, achievements);
}
