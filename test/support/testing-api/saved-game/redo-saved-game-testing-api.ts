import { LocalGameRepository } from '../../../../src/adapters/local-game-repository';
import { LocalProgressRepository } from '../../../../src/adapters/local-progress-repository';
import type { MoveCodec } from '../../../../src/adapters/move-codec';
import type { MoveResult } from '../../../../src/application/game/move-result';
import type { BoardState } from '../../../../src/domain/engine/board/board-state';
import type { Cloneable } from '../../../../src/domain/engine/cloneable';
import { GameFactory } from '../../../../src/domain/engine/factory/game-factory';
import type { IVariantFactory } from '../../../../src/domain/engine/factory/variant-factory';
import type { GameId } from '../../../../src/domain/shared/game-id';
import { TopologyId } from '../../../../src/domain/shared/topology-id';
import { factoriesOf, startGameOver, valueOf } from '../../application/game-use-cases';
import { RecordingPublisher } from '../../application/recording-publisher';
import { SavedGameStoreDouble } from '../../doubles/saved-game-store-double';
import { CountingMatchIds } from '../../engine/match-id';
import { firstMoveOf } from '../../engine/variant-game';
import { GameIdMother } from '../../mothers/game-id-mother';
import { threeDominoFitFactory } from '../../variants/hexa-fit/fit-game';
import { TestingApi } from '../testing-api';
import { applyMoveOver, redoMoveOver, undoMoveOver } from '../wiring/play-wiring';
import { savedScoreOver } from '../wiring/saved-game-wiring';

// A codec for a game that no app codec serves yet. It writes the same data for each move,
// and no test here reads a record back.
function writeOnlyCodec<TMove>(): MoveCodec<TMove> {
  return {
    version: 1,
    toData: () => 'a move',
    toMove: () => {
      throw new RangeError('The test codec reads no move.');
    },
  };
}

// The game use cases of `factory` with a saved game over `store`, with the real repositories.
function savedGameUseCases<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
  TPiece,
>(
  factory: IVariantFactory<TCell, TCoord, TMove, TState, TPiece>,
  gameId: GameId,
  store: SavedGameStoreDouble,
) {
  const games = new LocalGameRepository<TCell, TCoord, TMove, TState>(
    store,
    TopologyId.square,
    gameId,
    writeOnlyCodec(),
  );
  const savedScore = savedScoreOver({
    savedGame: games,
    progress: new LocalProgressRepository(store),
    model: factory.createProgressModel(),
    gameId,
  });
  const startGame = startGameOver(
    factoriesOf(new GameFactory(gameId, factory, new CountingMatchIds())),
    games,
    gameId,
  );
  const applyMove = applyMoveOver(games, new RecordingPublisher(), undefined, savedScore);
  const undoMove = undoMoveOver(games, savedScore);
  const redoMove = redoMoveOver(games, savedScore);
  return {
    // Starts a game, plays its first valid move and takes it back.
    playAndUndo: async () => {
      valueOf(await startGame.execute({}));
      valueOf(await applyMove.execute({ move: firstMoveOf(factory) }));
      valueOf(await undoMove.execute({}));
    },
    redo: () => redoMove.execute({}),
  };
}

// The Testing API of `RedoMove` with a saved game (#529). No registered game with no levels
// redoes, so it gives the saved game to the use cases of a Fit game of three dominoes, whose
// history redoes. The repositories are real, over a store double.
export class RedoSavedGameTestingApi extends TestingApi<unknown> {
  private readonly store = new SavedGameStoreDouble();
  private readonly game = savedGameUseCases(
    threeDominoFitFactory(),
    GameIdMother.fit(),
    this.store,
  );

  givenAPlayedAndUndoneMove(): this {
    return this.arrange(() => this.game.playAndUndo());
  }

  whenTheMoveIsRedone(): Promise<this> {
    return this.act(() => this.game.redo());
  }

  // The move and the undo of the given step wrote the saved game once each. The redo wrote it
  // once more, with the three actions.
  thenTheRedoIsWrittenInTheSavedGame(): this {
    expect((this.value() as MoveResult<unknown, unknown>).saveFailure).toBeUndefined();
    const writes = this.store.writesOf('saved-game:');
    expect(writes).toHaveLength(3);
    expect(JSON.parse(writes[2])).toMatchObject({ actions: [{ move: 'a move' }, 'undo', 'redo'] });
    return this;
  }
}
