import { SavedGameScore } from '../../../../src/application/game/saved-game-score';
import type { ProgressRepository } from '../../../../src/application/ports/progress-repository';
import type { SavedGame } from '../../../../src/application/ports/saved-game';
import type { GameId } from '../../../../src/domain/shared/game-id';
import { SaveOwnedProgress } from '../../../../src/application/progress/save-progress';
import { saveProgressOver } from './progress-wiring';
import type { IProgressModel } from '../../../../src/domain/progress/progress-model';

// The one place of test/ that constructs `SavedGameScore` (issues #495 and #529).

export interface SavedScoreParts {
  readonly savedGame: SavedGame;
  readonly progress: ProgressRepository;
  readonly model: IProgressModel;
  readonly gameId: GameId;
}

export function savedScoreOver(parts: SavedScoreParts): SavedGameScore {
  const { savedGame, progress, model, gameId } = parts;
  const save = new SaveOwnedProgress(saveProgressOver(progress, model, gameId));
  return new SavedGameScore(savedGame, progress, save, gameId);
}
