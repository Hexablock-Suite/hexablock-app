import type { KeyValueStore } from '../../../../src/adapters/key-value-store';
import { RegionSize } from '../../../../src/domain/engine/geometry/region-size';
import type { Clock } from '../../../../src/domain/engine/turn/clock';
import {
  MergeFactory,
  MergeSettings,
} from '../../../../src/domain/variants/hexa-merge/merge-factory';
import { MergeTile } from '../../../../src/domain/variants/hexa-merge/merge-tile';
import { CompositionRoot } from '../../../../src/infrastructure/composition-root';
import type { RegisteredGame } from '../../../../src/infrastructure/game-registry';
import { type BoardFigure, registeredGames } from '../../../../src/infrastructure/registered-games';
import { RecordingLogger } from '../../application/recording-logger';
import { ManualClock } from '../../engine/manual-clock';
import { GameIdMother } from '../../mothers/game-id-mother';

type GamesOf = (figure: BoardFigure<unknown>, clock: Clock) => RegisteredGame[];

// The composition root of the move Testing APIs (issue #495). Its clock does not move,
// and its logger writes nothing to the console. With `store`, the root keeps and continues the
// saved games of that store. `gamesOf` gives its games, by default the registered ones.
export function movesRoot(store?: KeyValueStore, gamesOf?: GamesOf): CompositionRoot {
  return new CompositionRoot(
    { clock: new ManualClock(), logger: new RecordingLogger(), store },
    gamesOf,
  );
}

// The registered games, where Hexa Merge plays on 19 cells to the target `target` (#854). A lower
// target makes a short game. Only the settings of the real `MergeFactory` change: the offer to
// continue and the other parts of the entry are the registered ones.
export function gamesWithTheMergeTarget(target: number): GamesOf {
  return (figure, clock) =>
    registeredGames(figure, clock).map((game) =>
      game.gameId.equals(GameIdMother.merge()) ? withTarget(game, figure, target) : game,
    );
}

function withTarget(
  game: RegisteredGame,
  { geometry }: BoardFigure<unknown>,
  target: number,
): RegisteredGame {
  const settings = MergeSettings.of(RegionSize.of(3), MergeTile.of(target));
  const factory: unknown = new MergeFactory(geometry, settings);
  return {
    ...game,
    withFactory: (next) =>
      game.withFactory({
        // The entry hides the types of its factory. Both factories are a `MergeFactory`.
        use: (id, registered, levels, offer, codec) =>
          next.use(id, factory as typeof registered, levels, offer, codec),
      }),
  };
}
