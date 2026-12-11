import type { LocalGameRepository } from '../adapters/local-game-repository';
import { NO_BEST_SCORE } from '../adapters/absent-collaborators';
import type { BestScoreSource } from '../adapters/game-presenter';
import { EndlessGameEnd } from '../application/game/endless-game-end';
import type { GameEnd } from '../application/game/finish-game';
import { LevelGameEnd } from '../application/game/level-game-end';
import { SavedGameScore } from '../application/game/saved-game-score';
import type { SavedGameKeeper } from '../application/game/saved-game-keeper';
import { SavedLevelGame } from '../application/game/saved-level-game';
import type { ProgressRepository } from '../application/ports/progress-repository';
import type { LoadProgressRequest } from '../application/progress/load-progress';
import type { ProgressSummary } from '../application/progress/progress-summary';
import type { OwnedResult, SavedProgress } from '../application/progress/save-progress';
import type { SyncProgressRequest } from '../application/progress/sync-progress';
import type { UseCase } from '../application/use-case';
import type { BoardState } from '../domain/engine/board/board-state';
import type { Cloneable } from '../domain/engine/cloneable';
import type { GameId } from '../domain/shared/game-id';

// The route that a tap on a game of the map opens (#173): the level selector of a game with
// levels, or the game screen. The two names are the typed routes of `app/`, so `router.push()`
// stays typed.
export type GameRoute = '/levels/[gameId]' | '/game/[gameId]';

// The one `LoadProgress` of the root, which reads the saved record of a game, or `undefined` on a
// root with no local store.
export type RecordLoad = UseCase<LoadProgressRequest, ProgressSummary | undefined> | undefined;

// What the keeper of the saved game of one game on one board figure takes (#529, #531): the
// repository of its running game, which is its saved game too, the progress repository of the
// root, the save of the score of a left game, the id of the game and the one `SyncProgress`.
export interface KeeperParts<TState extends BoardState<unknown, unknown> & Cloneable<TState>> {
  readonly local: LocalGameRepository<unknown, unknown, unknown, TState>;
  readonly progress: ProgressRepository;
  readonly saveLeftScore: UseCase<OwnedResult, SavedProgress>;
  readonly gameId: GameId;
  readonly syncProgress: UseCase<SyncProgressRequest, void> | undefined;
}

// The kind of a game (#808). The registry entry of each game holds one, and every reader of the
// kind asks it: `finishGame()` of the root for the end of the game, `buildGameUseCases()` for the
// keeper of the saved game, `gameSession()` of the root for the best score of the score sign, and
// the map and `route-ids.ts` for the route. So a new kind, as a game with levels and a high score
// at the same time, is one new class that implements this interface and one registry entry.
export interface GameKind {
  // The route that a tap on the game opens.
  readonly route: GameRoute;
  // True when the game takes a `LevelVariant`. `registered()` reads it. A registry entry whose
  // level variant does not agree with its kind throws a RangeError.
  readonly takesLevels: boolean;
  // The `GameEnd` of the `FinishGame` of the game `gameId` (#704, decision 61).
  endOf(gameId: GameId, record: RecordLoad): GameEnd;
  // The keeper of the saved game of the game of `parts` (#529, #531).
  keeperOf<TState extends BoardState<unknown, unknown> & Cloneable<TState>>(
    parts: KeeperParts<TState>,
  ): SavedGameKeeper;
  // Where the presenter of the game `gameId` reads the best score of the score sign (#678).
  bestScoreOf(gameId: GameId, record: RecordLoad): BestScoreSource;
}

// The kind of a game with levels, today Fit and Sort. A tap opens the level selector. A won level
// saves its result, the saved game holds the level in progress, and the score sign shows no best.
export class LevelGameKind implements GameKind {
  readonly route = '/levels/[gameId]';
  readonly takesLevels = true;

  endOf(gameId: GameId): GameEnd {
    return new LevelGameEnd(gameId);
  }

  keeperOf<TState extends BoardState<unknown, unknown> & Cloneable<TState>>(
    parts: KeeperParts<TState>,
  ): SavedGameKeeper {
    return new SavedLevelGame(parts.local, parts.progress, parts.local);
  }

  bestScoreOf(): BestScoreSource {
    return NO_BEST_SCORE;
  }
}

// The kind of a game with no levels and a high score, today Lines and Merge. A tap opens the game
// screen. Each end saves the score, the saved game holds the pending score, and the score sign shows
// the best score through `LoadProgress`. A root with no local store reads no best score.
export class EndlessGameKind implements GameKind {
  readonly route = '/game/[gameId]';
  readonly takesLevels = false;

  endOf(gameId: GameId, record: RecordLoad): GameEnd {
    return new EndlessGameEnd(gameId, record);
  }

  keeperOf<TState extends BoardState<unknown, unknown> & Cloneable<TState>>(
    parts: KeeperParts<TState>,
  ): SavedGameKeeper {
    const { local, progress, saveLeftScore, gameId, syncProgress } = parts;
    return new SavedGameScore(local, progress, saveLeftScore, gameId, syncProgress);
  }

  bestScoreOf(gameId: GameId, record: RecordLoad): BestScoreSource {
    return record === undefined ? NO_BEST_SCORE : { execute: () => record.execute({ gameId }) };
  }
}
