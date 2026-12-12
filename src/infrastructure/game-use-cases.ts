import { InMemoryGameRepository } from '../adapters/in-memory-game-repository';
import { LocalGameRepository } from '../adapters/local-game-repository';
import type { MoveCodec } from '../adapters/move-codec';
import type { KeyValueStore } from '../adapters/key-value-store';
import { LevelGameFactories } from '../adapters/level-game-factories';
import { ApplyMove, type ApplyMoveRequest } from '../application/game/apply-move';
import type { ContinueOffer } from '../application/ports/continue-offer';
import type { GameEventPublisher } from '../application/ports/game-event-publisher';
import {
  EndSavedGame,
  type EndedSavedGame,
  type EndSavedGameRequest,
} from '../application/game/end-saved-game';
import { ContinueOrStartGame } from '../application/game/continue-or-start-game';
import {
  ContinueSavedGame,
  type ContinueSavedGameRequest,
} from '../application/game/continue-saved-game';
import {
  FindSavedGame,
  type FindSavedGameRequest,
  type FoundSavedGame,
} from '../application/game/find-saved-game';
import {
  KeepSavedGame,
  type KeepSavedGameRequest,
  type KeptSavedGame,
} from '../application/game/keep-saved-game';
import { OpenGame, type OpenedGame } from '../application/game/open-game';
import type { SavedGameKeeper } from '../application/game/saved-game-keeper';
import type { LevelRepository } from '../application/ports/level-repository';
import type { MoveResult, ViewOf } from '../application/game/move-result';
import type { ProgressRepository } from '../application/ports/progress-repository';
import type { SavedGame } from '../application/ports/saved-game';
import { RedoMove, type RedoMoveRequest } from '../application/game/redo-move';
import {
  SaveOwnedProgress,
  SaveProgress,
  type SavedProgress,
} from '../application/progress/save-progress';
import { type SyncProgressRequest } from '../application/progress/sync-progress';
import { StartGame, type StartGameRequest } from '../application/game/start-game';
import { StartNewGame } from '../application/game/start-new-game';
import { UndoMove, type UndoMoveRequest } from '../application/game/undo-move';
import { PauseGame, type PauseGameRequest } from '../application/game/pause-game';
import {
  PreviewMove,
  type MovePreview,
  type PreviewMoveRequest,
} from '../application/game/preview-move';
import { ReadPlayTime, type ReadPlayTimeRequest } from '../application/game/read-play-time';
import { ResumeGame, type ResumeGameRequest } from '../application/game/resume-game';
import type { UseCase } from '../application/use-case';
import type { BoardState, SnapshotOf } from '../domain/engine/board/board-state';
import type { Cloneable } from '../domain/engine/cloneable';
import type { RandomSource } from '../domain/engine/random/random-source';
import type { ElapsedTime } from '../domain/shared/elapsed-time';
import type { GameId } from '../domain/shared/game-id';
import type { GameResult } from '../domain/progress/progress-model';
import { TopologyId } from '../domain/shared/topology-id';
import type { Decorate } from './decorate';
import type { GameKind } from './game-kind';

// The game use cases of one game. Each one is behind the `UseCase` input port (decision 9)
// and inside its aspects, so a presenter never sees a concrete use case.
// `pauseGame` and `resumeGame` pause and resume the running game for the pause sign (#295).
// `readPlayTime` gives the time of play of the running game for the clock of the screen (#685).
// `previewMove` asks which of some moves the running game would accept first, for the drag preview
// (#291, #715), and which spaces that move would clear (#825).
// `TView` is the variant data of the response (decision 29).
// `saveProgress()` gives the `SaveProgress` of the game. It records a result with the progress
// model of the played copy of the running game (#180, #523). Each call gives the same use case.
// A root with no local store throws a RangeError, as `loadProgress()` does.
// `savedGame` holds the saved game of the game (`SavedGameParts`). It exists only on a root with
// a local store, for a game with a move codec (#529 to #531, #627). The code that reads one of its
// members reads all of them, so they come together in one optional member (#809).
export interface GameUseCases<TCell = unknown, TCoord = unknown, TMove = unknown, TView = unknown> {
  readonly startGame: UseCase<StartGameRequest, MoveResult<TCell, TCoord, TView>>;
  readonly applyMove: UseCase<ApplyMoveRequest<TMove>, MoveResult<TCell, TCoord, TView>>;
  readonly undoMove: UseCase<UndoMoveRequest, MoveResult<TCell, TCoord, TView>>;
  readonly redoMove: UseCase<RedoMoveRequest, MoveResult<TCell, TCoord, TView>>;
  readonly pauseGame: UseCase<PauseGameRequest, void>;
  readonly resumeGame: UseCase<ResumeGameRequest, void>;
  readonly readPlayTime: UseCase<ReadPlayTimeRequest, ElapsedTime | undefined>;
  readonly previewMove: UseCase<PreviewMoveRequest<TMove>, MovePreview<TCoord>>;
  saveProgress(): UseCase<GameResult, SavedProgress>;
  readonly savedGame?: SavedGameParts<TCell, TCoord, TView>;
}

// The saved game of one game (#529 to #531, #627). `keeper` gives the steps of the saved game of
// its running game. `findSavedGame` searches its saved game, `continueSavedGame` continues it,
// `endSavedGame` ends a saved game that a new game replaces, and `keepSavedGame` writes it again.
// `startNewGame`, `continueOrStartGame` and `openGame` chain those use cases for each answer of
// the player, so no screen chains them. `startNewGame` starts a game and ends the saved game that
// it replaces, `continueOrStartGame` is the answer «continue», and `openGame` is the open of a
// screen. `GamePresenter` takes the last three as its `SavedGameUseCases`.
export interface SavedGameParts<TCell = unknown, TCoord = unknown, TView = unknown> {
  readonly keeper: SavedGameKeeper;
  readonly findSavedGame: UseCase<FindSavedGameRequest, FoundSavedGame>;
  readonly continueSavedGame: UseCase<ContinueSavedGameRequest, MoveResult<TCell, TCoord, TView>>;
  readonly endSavedGame: UseCase<EndSavedGameRequest, EndedSavedGame>;
  readonly keepSavedGame: UseCase<KeepSavedGameRequest, KeptSavedGame>;
  readonly startNewGame: UseCase<StartGameRequest, MoveResult<TCell, TCoord, TView>>;
  readonly continueOrStartGame: UseCase<StartGameRequest, MoveResult<TCell, TCoord, TView>>;
  readonly openGame: UseCase<StartGameRequest, OpenedGame<TCell, TCoord, TView>>;
}

// What `StartGame` reads to refuse a locked level (#397): the one level repository and the
// progress repository of the root, the id of the game and the figure.
export interface LevelLock {
  readonly levels: LevelRepository;
  readonly progress: ProgressRepository | undefined;
  readonly gameId: GameId;
  readonly figure: TopologyId;
}

// The drivers of the saved game of a game (#529), with the move codec of the registered game
// (#530) and the kind of the game, which gives the keeper of its saved game (#531, #808). `readableOwner` gives the owner to the search
// and the continue of the saved game, and rejects when the read of the secure storage fails (#620).
export interface SavedGameDrivers {
  readonly readableOwner: Pick<ProgressRepository, 'owner'>;
  readonly store: KeyValueStore;
  readonly codec: MoveCodec<unknown>;
  readonly kind: GameKind;
  readonly syncProgress: UseCase<SyncProgressRequest, void> | undefined;
  readonly register: (savedGame: SavedGame) => void;
}

// The saved game of one game: its keeper, the use cases of the search, the continue, the end and
// the write of it, and the three use cases that chain them (#627). `startGame` is the decorated
// `StartGame` of the game.
function savedGameUseCases<TState extends BoardState<unknown, unknown> & Cloneable<TState>>(
  parts: {
    readonly local: LocalGameRepository<unknown, unknown, unknown, TState>;
    readonly factories: LevelGameFactories<unknown, unknown, unknown, TState>;
    readonly keeper: SavedGameKeeper;
    readonly readableOwner: Pick<ProgressRepository, 'owner'>;
  },
  startGame: UseCase<StartGameRequest, MoveResult<unknown, unknown, ViewOf<TState>>>,
  decorate: Decorate,
): SavedGameParts<unknown, unknown, ViewOf<TState>> {
  const { local, factories, keeper, readableOwner } = parts;
  const findSavedGame = decorate(new FindSavedGame(local, readableOwner), 'FindSavedGame');
  const continueSavedGame = decorate(
    new ContinueSavedGame(local, factories, readableOwner),
    'ContinueSavedGame',
  );
  const endSavedGame = decorate(new EndSavedGame(keeper), 'EndSavedGame');
  const startNewGame = decorate(new StartNewGame(startGame, endSavedGame), 'StartNewGame');
  return {
    keeper,
    findSavedGame,
    continueSavedGame,
    endSavedGame,
    keepSavedGame: decorate(new KeepSavedGame(local, keeper), 'KeepSavedGame'),
    startNewGame,
    continueOrStartGame: decorate(
      new ContinueOrStartGame(continueSavedGame, startNewGame),
      'ContinueOrStartGame',
    ),
    openGame: decorate(new OpenGame(findSavedGame, startNewGame), 'OpenGame'),
  };
}

// What the root builds for each registered game (#178, #295, #685, #291, #397, #529 to #531):
// one `StartGame`, one `ApplyMove`, one `UndoMove` and one `RedoMove`, one `PauseGame` and one
// `ResumeGame`, one `ReadPlayTime` and one `PreviewMove`, over one game repository. `StartGame` takes
// the `GameFactories` port, which `LevelGameFactories` implements over the level repository and the
// level variant of the game. So one `StartGame` starts every level of its game by the level id of the
// request (S3-13 in #151, option D, #172). Each `StartGame` also takes the one level repository, the
// progress repository, the id of its game and its figure, and it refuses a locked level (#397). A root
// with no store gives it no progress repository, so only the first level of each figure starts. Every
// `StartGame` takes the one random source of the root and gives each new match its draw.
// For each game and figure, the root also builds `SaveProgress` once, over the same progress
// repository and the game repository of that game. `StartGame` saves there the played copy of the
// level with its progress model, and `SaveProgress` counts the stars with it, so a save reads no
// level (#180, #523).
// The saved game (#529 to #531): for each game and figure on a root with a local store, the
// repository of the running game is a `LocalGameRepository` with the move codec of the registered
// game. Over it the builder makes one `SavedGameKeeper`, which the kind of the game gives (#808): a
// `SavedGameScore` for a game with no levels and a `SavedLevelGame` for a game with levels, and one `FindSavedGame`, one
// `ContinueSavedGame`, one `EndSavedGame` and one `KeepSavedGame` through `decorate()`. It gives the
// keeper to `ApplyMove`, `UndoMove`, `RedoMove` and `FinishGame`, and the use cases to `GamePresenter`.
// `FindSavedGame` and `ContinueSavedGame` read the owner with `readableOwner()` of the repository of
// the progress, so a failed read of the session is a failed read (#620).
//
// The game use cases of the game of `factories` over one new repository, each through
// `decorate`. Every game shares the id generator, the event bus and the level repository,
// so each one exists once in the app. The logger reaches a use case only through `decorate`.
// `StartGame` also takes `lock`, so it can refuse a locked level (#397).
// `ApplyMove` takes `offer`, the offer to continue of the registered game, if it has one (#578).
// `StartGame` takes `random`, the one random source of the root, and draws each new match (#530).
// With `saved`, the drivers of a saved game, the game repository is a `LocalGameRepository`, and
// the game use cases keep, find, continue and end its saved game (#529 to #531). `StartNewGame`,
// `ContinueOrStartGame` and `OpenGame` chain them for the presenter (#627). Each one calls the
// decorated use cases below it, so the log keeps every step.
// `SaveProgress` takes the progress repository of `lock` and the game repository, where
// `StartGame` saves the played copy with its progress model (#180, #523). With no progress
// repository, `saveProgress()` throws a RangeError.
export function buildGameUseCases<TState extends BoardState<unknown, unknown> & Cloneable<TState>>(
  factories: LevelGameFactories<unknown, unknown, unknown, TState>,
  lock: LevelLock,
  random: RandomSource,
  events: GameEventPublisher,
  decorate: Decorate,
  offer: ContinueOffer<SnapshotOf<TState>> | undefined,
  saved: SavedGameDrivers | undefined,
): GameUseCases<unknown, unknown, unknown, ViewOf<TState>> {
  const local =
    saved === undefined
      ? undefined
      : new LocalGameRepository<unknown, unknown, unknown, TState>(
          saved.store,
          lock.figure,
          lock.gameId,
          saved.codec,
        );
  if (local !== undefined) saved?.register(local);
  const games = local ?? new InMemoryGameRepository<unknown, unknown, unknown, TState>();
  const plainSave =
    lock.progress === undefined ? undefined : new SaveProgress(lock.progress, games, lock.gameId);
  const saveProgress = plainSave === undefined ? undefined : decorate(plainSave, 'SaveProgress');
  // The one home of «only a game with no levels has a pending score» (#529): the kind of the
  // registry entry of the game gives the keeper of its saved game (#808).
  let keeper: SavedGameKeeper | undefined;
  if (
    saved !== undefined &&
    local !== undefined &&
    lock.progress !== undefined &&
    plainSave !== undefined
  ) {
    // The save of a left score takes the owner of its record (#619), and the log names it as
    // `SaveProgress` too.
    const saveLeftScore = decorate(new SaveOwnedProgress(plainSave), 'SaveProgress');
    keeper = saved.kind.keeperOf({
      local,
      progress: lock.progress,
      saveLeftScore,
      gameId: lock.gameId,
      syncProgress: saved.syncProgress,
    });
  }
  const startGame = decorate(
    new StartGame(factories, games, lock.levels, lock.progress, lock.gameId, lock.figure, random),
    'StartGame',
  );
  return {
    ...(saved === undefined || local === undefined || keeper === undefined
      ? {}
      : {
          savedGame: savedGameUseCases(
            { local, factories, keeper, readableOwner: saved.readableOwner },
            startGame,
            decorate,
          ),
        }),
    startGame,
    applyMove: decorate(new ApplyMove(games, events, offer, keeper), 'ApplyMove'),
    undoMove: decorate(new UndoMove(games, keeper), 'UndoMove'),
    redoMove: decorate(new RedoMove(games, keeper), 'RedoMove'),
    pauseGame: decorate(new PauseGame(games), 'PauseGame'),
    resumeGame: decorate(new ResumeGame(games), 'ResumeGame'),
    readPlayTime: decorate(new ReadPlayTime(games), 'ReadPlayTime'),
    previewMove: decorate(new PreviewMove(games), 'PreviewMove'),
    saveProgress: () => {
      if (saveProgress === undefined) {
        throw new RangeError('The root has no local store, so it saves no progress.');
      }
      return saveProgress;
    },
  };
}
