import { GameResult } from '../../domain/progress/progress-model';
import type { LevelId } from '../../domain/progress/level-id';
import type { GameId } from '../../domain/shared/game-id';
import type { Score } from '../../domain/shared/score';
import type { FinishGameRequest, GameEnd, NextChoice } from './finish-game';

// The end of a game with levels (D26, #704, classes.md decision 61).
// - A won level saves its level result: its level id, its moves and its time. A lost level saves
//   nothing, and neither does a win with no level id or no move count (SAV-03).
// - After a lost level, the player can retry it. After a won level, the player can go on to the next
//   level, when `FinishGame` found one that is not locked (RES-01).
// - The game keeps no high score, and the sign shows its stars in place of a record ribbon.
export class LevelGameEnd implements GameEnd {
  constructor(private readonly gameId: GameId) {}

  resultOf(request: FinishGameRequest, victory: boolean): GameResult | undefined {
    const { score, moves, levelId, elapsedMs } = request;
    if (!victory || moves === undefined || levelId === undefined) return undefined;
    return GameResult.of({
      gameId: this.gameId,
      score,
      moves,
      levelId,
      ...(elapsedMs === undefined ? {} : { elapsedMs }),
    });
  }

  async highScore(): Promise<Score | undefined> {
    return undefined;
  }

  choiceOf(victory: boolean, next: LevelId | undefined): NextChoice | undefined {
    if (!victory) return { kind: 'retry' };
    return next === undefined ? undefined : { kind: 'next-level', levelId: next };
  }

  showsRecordRibbon(): boolean {
    return false;
  }
}
