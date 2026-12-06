import { FinishGame, type PlayedGame } from '../../../../src/application/game/finish-game';
import type { AnonymousProgress } from '../../../../src/application/ports/anonymous-progress';
import type { LevelRepository } from '../../../../src/application/ports/level-repository';
import type { ProgressGateway } from '../../../../src/application/ports/progress-gateway';
import type { ProgressRepository } from '../../../../src/application/ports/progress-repository';
import type { SessionStore } from '../../../../src/application/ports/session-store';
import type { UseCase } from '../../../../src/application/use-case';
import type { SavedProgress } from '../../../../src/application/progress/save-progress';
import type { LevelDefinition } from '../../../../src/domain/progress/level-definition';
import type { LevelId } from '../../../../src/domain/progress/level-id';
import type { GameResult, IProgressModel } from '../../../../src/domain/progress/progress-model';
import {
  listLevelsOver,
  loadProgressOver,
  saveProgressOver,
  wrappedSyncProgressOver,
} from './progress-wiring';

// The one place of test/ that constructs `FinishGame` (issue #495).

export interface FinishGameParts {
  readonly game: PlayedGame;
  readonly levels: LevelRepository;
  readonly progress: ProgressRepository & AnonymousProgress;
  readonly sessions: SessionStore;
  readonly gateway: ProgressGateway;
  // The progress model of a level, and of a game with no levels.
  readonly levelModelOf: (definition: LevelDefinition) => IProgressModel;
  readonly endlessModel: () => IProgressModel;
}

// `FinishGame` as the composition root builds it: its `SaveProgress` takes the progress model of
// the level of the result, and `SyncProgress` has its `SessionAspect`. A case ends a game with no
// start, so the played copy of a result comes from the level repository. It also gives the reads
// of the same progress.
export function finishGameOver(parts: FinishGameParts) {
  const { game, levels, progress, sessions, gateway } = parts;
  const listLevels = listLevelsOver(levels, progress);
  const modelOf = async (levelId: LevelId | undefined) => {
    if (levelId === undefined) return parts.endlessModel();
    const definition = await levels.levelOf(game.gameId, levelId);
    if (definition === undefined) throw new RangeError('The game has no level with this id.');
    return parts.levelModelOf(definition);
  };
  const saveProgress: UseCase<GameResult, SavedProgress> = {
    execute: async (result) =>
      saveProgressOver(progress, await modelOf(result.levelOfPlay()), game.gameId).execute(result),
  };
  const loadProgress = loadProgressOver(progress);
  const finishGame = new FinishGame(
    game,
    saveProgress,
    listLevels,
    wrappedSyncProgressOver({ sessions, progress, gateway }),
    undefined,
    loadProgress,
  );
  return { finishGame, listLevels, loadProgress };
}
