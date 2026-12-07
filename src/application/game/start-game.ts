import type { BoardState } from '../../domain/engine/board/board-state';
import type { Cloneable } from '../../domain/engine/cloneable';
import type { GameId } from '../../domain/shared/game-id';
import type { TopologyId } from '../../domain/shared/topology-id';
import type { RandomSource } from '../../domain/engine/random/random-source';
import type { LevelDefinition } from '../../domain/progress/level-definition';
import type { LevelId } from '../../domain/progress/level-id';
import { LevelStatus } from '../../domain/progress/level-status';
import { Outcome } from '../../domain/engine/events/outcome';
import type { GameFactories } from '../ports/game-factories';
import type { GameRepository } from '../ports/game-repository';
import type { LevelRepository } from '../ports/level-repository';
import { moveResultOf, type MoveResult, type ViewOf } from './move-result';
import type { ProgressRepository } from '../ports/progress-repository';
import { caughtError, FailureCode, Result, UseCaseError } from '../result';
import type { UseCase } from '../use-case';

// The request of `StartGame` (S3-13 in #151, issue #172). `levelId` names the level
// that the player chose. It is optional, because a game with no levels has no level id.
export interface StartGameRequest {
  readonly levelId?: LevelId;
}

const LOCKED = 'The level is locked.';
const NO_LEVEL = 'The game has no level with this id.';

// Opens a new game of one variant (APP-FR-01, APP-FR-03, view 3.2).
// It asks its `GameFactories` port for the `GameFactory` of the level of the request,
// asks that factory for the started game and saves it in the game repository
// (classes.md decisions 10 and 40). So the use case keeps the choice of the level.
// It reads the levels once per call, so the lock check and the factory take one copy of the
// level. It saves that copy and its progress model with the game: the stars are counted with
// the copy that the player plays (STA-06, #523). The next start reads the levels again.
// It builds no part of the game, so it never names a variant.
// It takes one draw of the random source for each new game and gives it to the factory
// (classes.md decision 31, #530). The game keeps the draw, so a saved game can be played again.
// The composition root builds one `StartGame` for each game and figure, with its aspects,
// and injects the port that `LevelGameFactories` of layer 3 implements.
// A request with a level id starts only a level that the player can play (APP-FR-02, #397).
// Every caller passes here, so a link to a locked level cannot start it.
// The use case asks `LevelStatus.ofFigure()` of layer 1 for the levels of its game on its figure,
// with their status, as `ListLevels` does (LVL-04, issue #524).
// A completed level and an open level start. A locked level gives a `level-locked` failure.
// With no progress repository, or with no saved progress, only the first level is open.
// A level id that the list of the game does not hold gives a `level-not-found` failure (#706).
// A port that throws or a factory that throws gives a `start-failed` failure.
// A failed start keeps the old game of the repository.
export class StartGame<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
> implements UseCase<StartGameRequest, MoveResult<TCell, TCoord, ViewOf<TState>>> {
  constructor(
    private readonly factories: GameFactories<TCell, TCoord, TMove, TState>,
    private readonly games: GameRepository<TCell, TCoord, TMove, TState>,
    private readonly levels: LevelRepository,
    private readonly progress: ProgressRepository | undefined,
    private readonly gameId: GameId,
    private readonly figure: TopologyId,
    private readonly random: RandomSource,
  ) {}

  async execute(
    request: StartGameRequest,
  ): Promise<Result<MoveResult<TCell, TCoord, ViewOf<TState>>>> {
    try {
      const { levelId } = request;
      let level: LevelDefinition | undefined;
      if (levelId !== undefined) {
        const levels = await this.levels.list(this.gameId);
        if (await this.isLocked(levels, levelId)) {
          return Result.failure(new UseCaseError(FailureCode.levelLocked, LOCKED));
        }
        level = levels.find((listed) => listed.levelId().equals(levelId));
        if (level === undefined) {
          return Result.failure(new UseCaseError(FailureCode.levelNotFound, NO_LEVEL, levelId));
        }
      }
      const factory = this.factories.factoryFor(level);
      const engine = factory.createGame(this.random.next());
      this.games.replace(engine, { level, progressModel: factory.createProgressModel() });
      return Result.success(moveResultOf(engine, Outcome.playing));
    } catch (thrown) {
      return Result.failure(caughtError(FailureCode.startFailed, thrown));
    }
  }

  // Whether `LevelStatus.ofFigure()` gives the level `levelId` of `levels` the status `locked`.
  // A level that the list of the figure does not hold is not locked.
  private async isLocked(levels: readonly LevelDefinition[], levelId: LevelId): Promise<boolean> {
    const progress =
      this.progress === undefined
        ? undefined
        : await this.progress.load(await this.progress.owner(), this.gameId);
    const found = LevelStatus.ofFigure(levels, this.figure, progress).find(([level]) =>
      level.levelId().equals(levelId),
    );
    return found !== undefined && found[1].equals(LevelStatus.locked);
  }
}
