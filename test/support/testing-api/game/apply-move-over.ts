import { ApplyMove } from '../../../../src/application/game/apply-move';
import type { GameEventPublisher } from '../../../../src/application/ports/game-event-publisher';
import type { GameRepository } from '../../../../src/application/ports/game-repository';
import type { BoardState } from '../../../../src/domain/engine/board/board-state';
import type { Cloneable } from '../../../../src/domain/engine/cloneable';

// `ApplyMove` over a repository that is not the one of `gameUseCases()`.
export function applyMoveOver<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
>(games: GameRepository<TCell, TCoord, TMove, TState>, events: GameEventPublisher) {
  return new ApplyMove(games, events);
}
