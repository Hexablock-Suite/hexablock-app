import type { Achievement } from '../../../../src/application/achievements/achievement';
import { ListAchievements } from '../../../../src/application/achievements/list-achievements';
import { SessionAspect } from '../../../../src/application/aspects/session-aspect';
import { ListLevels } from '../../../../src/application/levels/list-levels';
import type { AchievementCounterRepository } from '../../../../src/application/ports/achievement-counter-repository';
import type { AnonymousProgress } from '../../../../src/application/ports/anonymous-progress';
import type { LevelRepository } from '../../../../src/application/ports/level-repository';
import type { ProgressGateway } from '../../../../src/application/ports/progress-gateway';
import type { ProgressRepository } from '../../../../src/application/ports/progress-repository';
import type { SessionStore } from '../../../../src/application/ports/session-store';
import { LoadProgress } from '../../../../src/application/progress/load-progress';
import { SaveProgress } from '../../../../src/application/progress/save-progress';
import { SyncProgress } from '../../../../src/application/progress/sync-progress';
import type { IProgressModel } from '../../../../src/domain/progress/progress-model';
import type { GameId } from '../../../../src/domain/shared/game-id';

// The one place of test/ where a Testing API gets the use cases of the progress, the levels and
// the achievements (issue #495). A new constructor argument changes this file only.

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

export function saveProgressOver(
  progress: ProgressRepository,
  model: IProgressModel,
  gameId: GameId,
): SaveProgress {
  return new SaveProgress(progress, model, gameId);
}

export function loadProgressOver(progress: ProgressRepository): LoadProgress {
  return new LoadProgress(progress);
}

export function listLevelsOver(levels: LevelRepository, progress: ProgressRepository): ListLevels {
  return new ListLevels(levels, progress);
}

export function listAchievementsOver(
  levels: LevelRepository,
  progress: ProgressRepository,
  counters: AchievementCounterRepository,
  achievements: readonly Achievement[],
): ListAchievements {
  return new ListAchievements(levels, progress, counters, achievements);
}
