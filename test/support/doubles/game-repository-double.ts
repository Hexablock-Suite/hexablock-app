import type { GameRepository } from '../../../src/application/ports/game-repository';
import type { BoardState } from '../../../src/domain/engine/board/board-state';
import type { Cloneable } from '../../../src/domain/engine/cloneable';
import type { GameEngine } from '../../../src/domain/engine/turn/game-engine';

// A repository whose `current()` or `replace()` throws, as a broken storage adapter would.
export class ThrowingGameRepository<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
> implements GameRepository<TCell, TCoord, TMove, TState> {
  constructor(private readonly failing: 'current' | 'replace') {}

  current(): GameEngine<TCell, TCoord, TMove, TState> | undefined {
    if (this.failing === 'current') throw new Error('The repository cannot read.');
    return undefined;
  }

  replace(_game: GameEngine<TCell, TCoord, TMove, TState>): void {
    if (this.failing === 'replace') throw new Error('The repository cannot write.');
  }

  playedCopyOf(): undefined {
    return undefined;
  }
}
