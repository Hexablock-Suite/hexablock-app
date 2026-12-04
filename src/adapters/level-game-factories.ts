import type { GameFactories } from '../application/ports/game-factories';
import type { BoardState } from '../domain/engine/board/board-state';
import type { Cloneable } from '../domain/engine/cloneable';
import { GameFactory } from '../domain/engine/factory/game-factory';
import type { LevelVariant } from '../domain/engine/factory/level-variant';
import type { GameId } from '../domain/shared/game-id';
import type { LevelDefinition } from '../domain/progress/level-definition';
import type { MatchIdGenerator } from '../domain/engine/factory/match-id-generator';
import type { IVariantFactory } from '../domain/engine/factory/variant-factory';

const NO_LEVEL = 'The game has no level with this id.';

// Adapter of the `GameFactories` port of layer 2 (S3-13 in #151, option D, issue #172).
// It gives `StartGame` the `GameFactory` of one game.
// - With no level, it gives the factory of the variant factory that the composition root
//   registered. A game with no levels, such as Hexa Lines and Hexa Merge, always starts so.
//   A game with levels starts so until the level selector passes a level id (#173).
// - With a level, its `LevelVariant` builds the variant factory of that definition. A game with
//   no `LevelVariant` has no levels, so it throws a RangeError, and the error carries the level
//   id as its `cause`.
// It reads no level: `StartGame` reads the definition once and gives it (STA-06, #523).
// Each `GameFactory` takes the `GameId` of the game and the one id generator of the root,
// so the games of every level get the `MatchId` of a new match (decision 40).
// The factory of a level also takes its level id, so each game of the level keeps it
// (decision 61, #180).
// It names no variant (rule `level-game-factories-no-variants`, issue #407): `LevelVariant`
// lives in the engine, and each variant folder holds its own level function, which pairs its
// level builder with its variant factory.
export class LevelGameFactories<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
> implements GameFactories<TCell, TCoord, TMove, TState> {
  private readonly registered: GameFactory<TCell, TCoord, TMove, TState>;

  constructor(
    private readonly gameId: GameId,
    variant: IVariantFactory<TCell, TCoord, TMove, TState, unknown>,
    private readonly ids: MatchIdGenerator,
    private readonly levelVariant?: LevelVariant<TCell, TCoord, TMove, TState>,
  ) {
    this.registered = new GameFactory(gameId, variant, ids);
  }

  factoryFor(level?: LevelDefinition): GameFactory<TCell, TCoord, TMove, TState> {
    if (level === undefined) return this.registered;
    const { levelVariant } = this;
    if (levelVariant === undefined) throw new RangeError(NO_LEVEL, { cause: level.levelId() });
    return new GameFactory(this.gameId, levelVariant.factoryOf(level), this.ids, level.levelId());
  }
}
