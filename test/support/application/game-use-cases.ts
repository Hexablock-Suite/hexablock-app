import type { GameEventPublisher } from '../../../src/application/ports/game-event-publisher';
import type { GameFactories } from '../../../src/application/ports/game-factories';
import { InMemoryGameRepository } from '../../../src/adapters/in-memory-game-repository';
import type { GameRepository, PlayedCopy } from '../../../src/application/ports/game-repository';
import { HighScoreProgress } from '../../../src/domain/progress/high-score-progress';
import type { LevelRepository } from '../../../src/application/ports/level-repository';
import type { Result, UseCaseError } from '../../../src/application/result';
import type { StartGame } from '../../../src/application/game/start-game';
import type { BoardState } from '../../../src/domain/engine/board/board-state';
import type { Cloneable } from '../../../src/domain/engine/cloneable';
import type { GameEngine } from '../../../src/domain/engine/turn/game-engine';
import { GameFactory } from '../../../src/domain/engine/factory/game-factory';
import type { GameId } from '../../../src/domain/shared/game-id';
import { TopologyId } from '../../../src/domain/shared/topology-id';
import type { LevelDefinition } from '../../../src/domain/progress/level-definition';
import type { MatchIdGenerator } from '../../../src/domain/engine/factory/match-id-generator';
import type { RandomSource } from '../../../src/domain/engine/random/random-source';
import type { IVariantFactory } from '../../../src/domain/engine/factory/variant-factory';
import { CountingMatchIds } from '../engine/match-id';
import { gameIdOf } from '../engine/variant-game';
import { seededRandom } from '../engine/step-random';
import {
  applyMoveOver,
  pauseGameOver,
  previewMoveOver,
  readPlayTimeOver,
  redoMoveOver,
  resumeGameOver,
  startGameWith,
  undoMoveOver,
} from '../testing-api/wiring/play-wiring';
import { RecordingPublisher } from './recording-publisher';

// Helpers for the game use case tests. They exist only in test/.

// The game repository of the use case tests: the real adapter, which keeps zero or one engine
// in memory, with two additions for a test.
export class MemoryGameRepository<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
> extends InMemoryGameRepository<TCell, TCoord, TMove, TState> {
  // A test that places an engine by hand gives no played copy. Such a game has no level.
  override replace(
    game: GameEngine<TCell, TCoord, TMove, TState>,
    played: PlayedCopy = { progressModel: new HighScoreProgress() },
  ): void {
    super.replace(game, played);
  }

  // The running engine. A test that expects a game and finds none fails here.
  running(): GameEngine<TCell, TCoord, TMove, TState> {
    const game = this.current();
    if (game === undefined) throw new RangeError('No game is running.');
    return game;
  }
}

// A test double of the `GameFactories` port (issue #172). It gives the one factory `factory`
// to a start with no level id, and it rejects a level id, as a game with no levels does.
// `LevelGameFactories` of layer 3 comes with the composition root.
export function factoriesOf<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
>(factory: GameFactory<TCell, TCoord, TMove, TState>): GameFactories<TCell, TCoord, TMove, TState> {
  return {
    factoryFor: (level?: LevelDefinition) => {
      if (level !== undefined) {
        throw new RangeError('The game has no level with this id.', { cause: level.levelId() });
      }
      return factory;
    },
  };
}

// A test double of the `LevelRepository` port for a game with no levels.
export const noLevels: LevelRepository = {
  list: async () => [],
  levelOf: async () => undefined,
  unavailable: async () => [],
};

// A `StartGame` of the game `gameId` on the hexagon over `factories` and `games`, as the root
// builds it for a game with no levels (#397). With no level, no level id can start.
export function startGameOver<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
>(
  factories: GameFactories<TCell, TCoord, TMove, TState>,
  games: GameRepository<TCell, TCoord, TMove, TState>,
  gameId: GameId,
  random: RandomSource = seededRandom(1),
): StartGame<TCell, TCoord, TMove, TState> {
  const figure = TopologyId.hex;
  return startGameWith({ factories, games, levels: noLevels, gameId, figure, random });
}

// The game use cases of one variant over one shared repository.
// `ApplyMove` delivers the events of each turn to `events`. Its success carries each publisher
// failure as a failed delivery (issues 132, 233 and #342).
// `random` gives the draw of each new game. By default each game starts from the seed 1.
// `ids` gives the id of each game that `StartGame` opens. The first state of each game
// and its board take ids that `GameFactory` builds from that id (issue #236).
export function gameUseCases<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
  TPiece,
>(
  factory: IVariantFactory<TCell, TCoord, TMove, TState, TPiece>,
  events: GameEventPublisher = new RecordingPublisher(),
  ids: MatchIdGenerator = new CountingMatchIds(),
  random: RandomSource = seededRandom(1),
) {
  const games = new MemoryGameRepository<TCell, TCoord, TMove, TState>();
  return {
    games,
    startGame: startGameOver(
      factoriesOf(new GameFactory(gameIdOf(factory), factory, ids)),
      games,
      gameIdOf(factory),
      random,
    ),
    applyMove: applyMoveOver(games, events),
    undoMove: undoMoveOver(games),
    redoMove: redoMoveOver(games),
    pauseGame: pauseGameOver(games),
    resumeGame: resumeGameOver(games),
    readPlayTime: readPlayTimeOver(games),
    previewMove: previewMoveOver(games),
  };
}

// The value of a success. A failure fails the test with its error code.
export function valueOf<T>(result: Result<T>): T {
  if (!result.ok) throw new RangeError(`Expected a success, got ${result.error.code}.`);
  return result.value;
}

// The error of a failure. A success fails the test.
export function errorOf<T>(result: Result<T>): UseCaseError {
  if (result.ok) throw new RangeError('Expected a failure, got a success.');
  return result.error;
}
