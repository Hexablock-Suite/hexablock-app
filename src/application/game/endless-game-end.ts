import { GameResult } from '../../domain/progress/progress-model';
import type { LevelId } from '../../domain/progress/level-id';
import type { GameId } from '../../domain/shared/game-id';
import type { Score } from '../../domain/shared/score';
import type { LoadProgressRequest } from '../progress/load-progress';
import type { ProgressSummary } from '../progress/progress-summary';
import type { UseCase } from '../use-case';
import type { FinishGameRequest, GameEnd, NextChoice } from './finish-game';

// The end of a game with no levels (D26, #704, classes.md decision 61).
// - Each end of the game saves its score, a win and a game over alike (SAV-04).
// - The player can always start a new game (RES-02).
// - The result sign shows the high score after the save, and it shows a new record as a ribbon.
// With no `LoadProgress`, the game answers no high score.
export class EndlessGameEnd implements GameEnd {
  constructor(
    private readonly gameId: GameId,
    private readonly loadProgress?: UseCase<LoadProgressRequest, ProgressSummary | undefined>,
  ) {}

  resultOf(request: FinishGameRequest): GameResult {
    return GameResult.endless({ gameId: this.gameId, score: request.score });
  }

  // The high score after the save, through `LoadProgress`. A failed read gives none.
  async highScore(): Promise<Score | undefined> {
    const load = this.loadProgress;
    if (load === undefined) return undefined;
    try {
      const read = await load.execute({ gameId: this.gameId });
      return read.ok ? read.value?.highScore : undefined;
    } catch {
      return undefined;
    }
  }

  choiceOf(_victory: boolean, _next: LevelId | undefined): NextChoice {
    return { kind: 'new-start' };
  }

  showsRecordRibbon(): boolean {
    return true;
  }
}
