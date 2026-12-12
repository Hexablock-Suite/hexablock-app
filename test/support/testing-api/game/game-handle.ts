import type { MoveResult } from '../../../../src/application/game/move-result';
import type { MovePreview } from '../../../../src/application/game/preview-move';
import type { GameEventPublisher } from '../../../../src/application/ports/game-event-publisher';
import type { Result } from '../../../../src/application/result';
import type { BoardSnapshot, BoardState } from '../../../../src/domain/engine/board/board-state';
import type { Cloneable } from '../../../../src/domain/engine/cloneable';
import type { MatchIdGenerator } from '../../../../src/domain/engine/factory/match-id-generator';
import type { IVariantFactory } from '../../../../src/domain/engine/factory/variant-factory';
import type { GameEngine } from '../../../../src/domain/engine/turn/game-engine';
import type { ElapsedTime } from '../../../../src/domain/shared/elapsed-time';
import { gameUseCases, type MemoryGameRepository } from '../../application/game-use-cases';
import { phaseShownBy } from '../../engine/phase-name';
import { firstMoveOf } from '../../engine/variant-game';

export type Answer = Result<MoveResult<unknown, unknown, unknown>>;

// The cells, the score and the phase of the running game, so a test compares them by value.
// The game shows its phase through its answer to the move `probe`, and the probe changes nothing.
export function runningGameOf<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
>(games: MemoryGameRepository<TCell, TCoord, TMove, TState>, probe: TMove) {
  const engine = games.running();
  return [
    engine.snapshot().boardCopy().occupiedCells(),
    engine.snapshot().scoreSoFar(),
    phaseShownBy(engine, probe),
  ];
}

// The game use cases of one variant, with the types of the variant closed inside.
// So one Testing API can hold a game of any variant.
export function gameHandle<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
  TPiece,
>(
  factory: IVariantFactory<TCell, TCoord, TMove, TState, TPiece>,
  events?: GameEventPublisher,
  ids?: MatchIdGenerator,
) {
  const useCases = gameUseCases(factory, events, ids);
  const { games } = useCases;
  return {
    repository: games,
    start: (): Promise<Answer> => useCases.startGame.execute({}),
    play: (move: unknown): Promise<Answer> => useCases.applyMove.execute({ move: move as TMove }),
    undo: (): Promise<Answer> => useCases.undoMove.execute({}),
    pause: (): Promise<Result<void>> => useCases.pauseGame.execute({}),
    resume: (): Promise<Result<void>> => useCases.resumeGame.execute({}),
    readPlayTime: (): Promise<Result<ElapsedTime | undefined>> => useCases.readPlayTime.execute({}),
    preview: (moves: readonly unknown[]): Promise<Result<MovePreview<unknown>>> =>
      useCases.previewMove.execute({ moves: moves as readonly TMove[] }),
    firstMove: (): unknown => firstMoveOf(factory),
    current: (): unknown => games.current(),
    engine: () => games.running() as unknown as GameEngine<unknown, unknown, unknown, never>,
    photo: () => games.running().snapshot() as unknown as BoardSnapshot<unknown, unknown>,
    reading: (): unknown[] => runningGameOf(games, firstMoveOf(factory)),
  };
}

export type GameHandle = ReturnType<typeof gameHandle>;
