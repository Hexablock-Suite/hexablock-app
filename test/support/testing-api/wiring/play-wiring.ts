import { ApplyMove } from '../../../../src/application/game/apply-move';
import { PauseGame } from '../../../../src/application/game/pause-game';
import { PreviewMove } from '../../../../src/application/game/preview-move';
import { ReadPlayTime } from '../../../../src/application/game/read-play-time';
import { RedoMove } from '../../../../src/application/game/redo-move';
import { ResumeGame } from '../../../../src/application/game/resume-game';
import type { SavedGameScore } from '../../../../src/application/game/saved-game-score';
import { StartGame } from '../../../../src/application/game/start-game';
import { UndoMove } from '../../../../src/application/game/undo-move';
import type { GameEventPublisher } from '../../../../src/application/ports/game-event-publisher';
import type { GameFactories } from '../../../../src/application/ports/game-factories';
import type { GameRepository } from '../../../../src/application/ports/game-repository';
import type { LevelRepository } from '../../../../src/application/ports/level-repository';
import type { ProgressRepository } from '../../../../src/application/ports/progress-repository';
import type { ContinueOffer } from '../../../../src/application/ports/continue-offer';
import type { BoardState, SnapshotOf } from '../../../../src/domain/engine/board/board-state';
import type { Cloneable } from '../../../../src/domain/engine/cloneable';
import type { RandomSource } from '../../../../src/domain/engine/random/random-source';
import type { GameId } from '../../../../src/domain/shared/game-id';
import { seededRandom } from '../../engine/step-random';
import type { TopologyId } from '../../../../src/domain/shared/topology-id';

// The one place of test/ that constructs `StartGame`, `ApplyMove`, `UndoMove`, `RedoMove`,
// `PauseGame`, `ResumeGame`, `ReadPlayTime` and `PreviewMove` (issues #495, #295, #685 and #291). `gameUseCases()` and `levelGameOver()` build their games through it. A new
// constructor argument of one of these use cases changes this file only.

export interface StartGameParts<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
> {
  readonly factories: GameFactories<TCell, TCoord, TMove, TState>;
  readonly games: GameRepository<TCell, TCoord, TMove, TState>;
  readonly levels: LevelRepository;
  readonly progress?: ProgressRepository;
  readonly gameId: GameId;
  readonly figure: TopologyId;
  // The source of the draw of each new game. By default each game starts from the seed 1.
  readonly random?: RandomSource;
}

export function startGameWith<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
>(parts: StartGameParts<TCell, TCoord, TMove, TState>): StartGame<TCell, TCoord, TMove, TState> {
  const { factories, games, levels, progress, gameId, figure, random = seededRandom(1) } = parts;
  return new StartGame(factories, games, levels, progress, gameId, figure, random);
}

export function applyMoveOver<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
>(
  games: GameRepository<TCell, TCoord, TMove, TState>,
  events: GameEventPublisher,
  offer?: ContinueOffer<SnapshotOf<TState>>,
  savedScore?: SavedGameScore,
) {
  return new ApplyMove(games, events, offer, savedScore);
}

export function undoMoveOver<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
>(games: GameRepository<TCell, TCoord, TMove, TState>, savedScore?: SavedGameScore) {
  return new UndoMove(games, savedScore);
}

export function redoMoveOver<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
>(games: GameRepository<TCell, TCoord, TMove, TState>, savedScore?: SavedGameScore) {
  return new RedoMove(games, savedScore);
}

export function pauseGameOver<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
>(games: GameRepository<TCell, TCoord, TMove, TState>) {
  return new PauseGame(games);
}

export function resumeGameOver<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
>(games: GameRepository<TCell, TCoord, TMove, TState>) {
  return new ResumeGame(games);
}

export function readPlayTimeOver<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
>(games: GameRepository<TCell, TCoord, TMove, TState>) {
  return new ReadPlayTime(games);
}

export function previewMoveOver<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
>(games: GameRepository<TCell, TCoord, TMove, TState>) {
  return new PreviewMove(games);
}
