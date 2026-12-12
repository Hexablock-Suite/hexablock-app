import { LevelGameFactories } from '../../../../src/adapters/level-game-factories';
import type { GameEventPublisher } from '../../../../src/application/ports/game-event-publisher';
import type { LevelRepository } from '../../../../src/application/ports/level-repository';
import type { ProgressRepository } from '../../../../src/application/ports/progress-repository';
import type { BoardState } from '../../../../src/domain/engine/board/board-state';
import type { Cloneable } from '../../../../src/domain/engine/cloneable';
import type { LevelVariant } from '../../../../src/domain/engine/factory/level-variant';
import type { MatchIdGenerator } from '../../../../src/domain/engine/factory/match-id-generator';
import type { RandomSource } from '../../../../src/domain/engine/random/random-source';
import type { IVariantFactory } from '../../../../src/domain/engine/factory/variant-factory';
import type { GameId } from '../../../../src/domain/shared/game-id';
import { TopologyId } from '../../../../src/domain/shared/topology-id';
import { MemoryGameRepository } from '../../application/game-use-cases';
import { RecordingPublisher } from '../../application/recording-publisher';
import { CountingMatchIds } from '../../engine/match-id';
import { applyMoveOver, redoMoveOver, startGameWith, undoMoveOver } from './play-wiring';

// The game use cases of a game with levels (issue #495). `play-wiring.ts` constructs them.
// A game with no levels uses `gameUseCases()` and `startGameOver()` of
// `test/support/application/game-use-cases.ts`.

export interface LevelGameParts<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
> {
  readonly gameId: GameId;
  // The factory of a start with no level id.
  readonly registered: IVariantFactory<TCell, TCoord, TMove, TState, unknown>;
  readonly levels: LevelRepository;
  readonly levelVariant?: LevelVariant<TCell, TCoord, TMove, TState>;
  readonly progress?: ProgressRepository;
  readonly topology?: TopologyId;
  readonly ids?: MatchIdGenerator;
  readonly events?: GameEventPublisher;
  // The source of the draw of each new match. By default each match starts from the seed 1.
  readonly random?: RandomSource;
}

export function levelGameOver<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
>(parts: LevelGameParts<TCell, TCoord, TMove, TState>) {
  const games = new MemoryGameRepository<TCell, TCoord, TMove, TState>();
  const factories = new LevelGameFactories(
    parts.gameId,
    parts.registered,
    parts.ids ?? new CountingMatchIds(),
    parts.levelVariant,
  );
  return {
    games,
    factories,
    startGame: startGameWith({
      factories,
      games,
      levels: parts.levels,
      progress: parts.progress,
      gameId: parts.gameId,
      figure: parts.topology ?? TopologyId.hex,
      random: parts.random,
    }),
    applyMove: applyMoveOver(games, parts.events ?? new RecordingPublisher()),
    undoMove: undoMoveOver(games),
    redoMove: redoMoveOver(games),
  };
}
