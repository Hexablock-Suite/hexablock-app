import type { BoardState } from '../../domain/engine/board/board-state';
import type { Cloneable } from '../../domain/engine/cloneable';
import type { GameEngine } from '../../domain/engine/turn/game-engine';
import type { LevelDefinition } from '../../domain/progress/level-definition';
import type { LevelId } from '../../domain/progress/level-id';
import type { IProgressModel } from '../../domain/progress/progress-model';

// The copy that the running game was built from (STA-06, #523). `StartGame` saves it with the game.
// A newer copy of the level can arrive during the play, and this copy does not change.
export interface PlayedCopy {
  // The definition of the played level. A start with no level id has none.
  // The definition builds the board and the pieces of the level again.
  readonly level?: LevelDefinition;
  // The progress model of the variant factory that built the game. It counts the stars.
  readonly progressModel: IProgressModel;
}

// The read of the played copy. `SaveProgress` needs no other part of the repository (ISP).
export interface PlayedCopies {
  // Gives the copy of the running game when that game plays the level `levelId`, or, with no
  // level id, when it plays no level. It gives `undefined` when no game runs or when the
  // running game plays another level.
  playedCopyOf(levelId: LevelId | undefined): PlayedCopy | undefined;
}

// Output port and repository of the game aggregate (classes.md decisions 10 and 52).
// It saves and gives back the whole aggregate root, `GameEngine` (decision 26), and it keeps
// the played copy of that game next to it.
// No internal entity of the aggregate has a repository.
// The game use cases ask only for the running game, so the port has no search by a match id.
// `InMemoryGameRepository` in layer 3 implements it and keeps both in memory.
export interface GameRepository<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
> extends PlayedCopies {
  // Gives back the saved root, or `undefined` when no game runs.
  current(): GameEngine<TCell, TCoord, TMove, TState> | undefined;
  // Saves the root and its played copy in place of the ones that the repository holds.
  replace(game: GameEngine<TCell, TCoord, TMove, TState>, played: PlayedCopy): void;
}
