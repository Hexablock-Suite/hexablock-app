import type { GameRepository, PlayedCopy } from '../application/ports/game-repository';
import type { BoardState } from '../domain/engine/board/board-state';
import type { Cloneable } from '../domain/engine/cloneable';
import type { GameEngine } from '../domain/engine/turn/game-engine';
import type { LevelId } from '../domain/progress/level-id';

// Adapter of the `GameRepository` port: the repository of the game aggregate
// (classes.md decisions 10 and 52, issue #162). It keeps zero or one root in memory, with the
// played copy of that game (#523).
// The composition root builds one repository for each registered game, so two games
// of different variants never share a running game.
// It saves and gives back the whole root, `GameEngine`, and never copies it.
// Only the use cases of layer 2 read it. A presenter gets a plain `MoveResult`.
export class InMemoryGameRepository<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
> implements GameRepository<TCell, TCoord, TMove, TState> {
  private game: GameEngine<TCell, TCoord, TMove, TState> | undefined;
  private played: PlayedCopy | undefined;

  current(): GameEngine<TCell, TCoord, TMove, TState> | undefined {
    return this.game;
  }

  replace(game: GameEngine<TCell, TCoord, TMove, TState>, played: PlayedCopy): void {
    this.game = game;
    this.played = played;
  }

  playedCopyOf(levelId: LevelId | undefined): PlayedCopy | undefined {
    const running = this.played?.level?.levelId();
    const same =
      running === undefined
        ? levelId === undefined
        : levelId !== undefined && running.equals(levelId);
    return same ? this.played : undefined;
  }
}
