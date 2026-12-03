import { FinishGame, type PlayedGame } from '../../../../src/application/game/finish-game';
import type { AnonymousProgress } from '../../../../src/application/ports/anonymous-progress';
import type { LevelRepository } from '../../../../src/application/ports/level-repository';
import type { ProgressGateway } from '../../../../src/application/ports/progress-gateway';
import type { ProgressRepository } from '../../../../src/application/ports/progress-repository';
import type { SessionStore } from '../../../../src/application/ports/session-store';
import type { LevelDefinition } from '../../../../src/domain/progress/level-definition';
import type { IProgressModel } from '../../../../src/domain/progress/progress-model';
import {
  listLevelsOver,
  loadProgressOver,
  saveProgressOver,
  wrappedSyncProgressOver,
} from './progress-wiring';

// The one place of test/ where a Testing API gets `FinishGame` (issue #495).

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

// `FinishGame` as the composition root builds it: the `SaveProgress` of each level takes the
// progress model of that level, and `SyncProgress` has its `SessionAspect`. It also gives the
// reads of the same progress.
export function finishGameOver(parts: FinishGameParts) {
  const { game, levels, progress, sessions, gateway } = parts;
  const listLevels = listLevelsOver(levels, progress);
  const finishGame = new FinishGame(
    game,
    async (levelId) => {
      if (levelId === undefined) {
        return saveProgressOver(progress, parts.endlessModel(), game.gameId);
      }
      const definition = await levels.levelOf(game.gameId, levelId);
      if (definition === undefined) throw new RangeError('The game has no level with this id.');
      return saveProgressOver(progress, parts.levelModelOf(definition), game.gameId);
    },
    listLevels,
    wrappedSyncProgressOver({ sessions, progress, gateway }),
  );
  return { finishGame, listLevels, loadProgress: loadProgressOver(progress) };
}
