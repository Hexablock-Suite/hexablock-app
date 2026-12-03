import type { ProgressOwner } from '../application/ports/progress-owner';
import type { SavedGame, SavedGameTurn } from '../application/ports/saved-game';
import type { BoardState } from '../domain/engine/board/board-state';
import type { Cloneable } from '../domain/engine/cloneable';
import type { GameEngine } from '../domain/engine/turn/game-engine';
import type { GameId } from '../domain/shared/game-id';
import type { Score } from '../domain/shared/score';
import type { TopologyId } from '../domain/shared/topology-id';
import { InMemoryGameRepository } from './in-memory-game-repository';
import type { KeyValueStore } from './key-value-store';
import { pendingScoreIn, savedGameKey, savedGameText } from './saved-game-record';

// The repository of the running game of a game with no levels on a device with a local store
// (#529, classes.md decision 10). It keeps the running game in memory, as its parent does, and it
// implements `SavedGame`, its second role, over the `KeyValueStore`: one record per owner, for its
// one game and board figure (`saved-game-record.ts`).
// The turns run in one queue, one after the other, so no write passes an earlier one.
// It remembers in memory which game wrote each record. So a record that the game of a turn did not
// write, also each record that an earlier run of the app wrote, is the record of a left game.
export class LocalGameRepository<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
>
  extends InMemoryGameRepository<TCell, TCoord, TMove, TState>
  implements SavedGame
{
  // The game that wrote the record of each key in this run of the app.
  private readonly writers = new Map<string, GameEngine<TCell, TCoord, TMove, TState>>();
  // The end of the last turn.
  private lastTurn: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly store: KeyValueStore,
    private readonly figure: TopologyId,
    private readonly gameId: GameId,
  ) {
    super();
  }

  inTurn<T>(work: (turn: SavedGameTurn) => Promise<T>): Promise<T> {
    const turn = this.turnOf(this.current());
    const run = this.lastTurn.then(() => work(turn));
    this.lastTurn = run.catch(() => undefined);
    return run;
  }

  // The turn of the game `game`, which is `undefined` when no game runs.
  private turnOf(game: GameEngine<TCell, TCoord, TMove, TState> | undefined): SavedGameTurn {
    const keyOf = (owner: ProgressOwner) => savedGameKey(owner, this.figure, this.gameId);
    const wrote = (key: string) => game !== undefined && this.writers.get(key) === game;
    const remove = async (key: string) => {
      await this.store.remove(key);
      this.writers.delete(key);
    };
    return {
      leftScore: async (owner) => {
        const key = keyOf(owner);
        if (wrote(key)) return undefined;
        const text = await this.store.get(key);
        return text === undefined ? undefined : pendingScoreIn(text);
      },
      keep: async (owner: ProgressOwner, pendingScore: Score) => {
        const key = keyOf(owner);
        await this.store.set(key, savedGameText(pendingScore));
        if (game !== undefined) this.writers.set(key, game);
      },
      remove: (owner) => remove(keyOf(owner)),
      removeOwn: async (owner) => {
        const key = keyOf(owner);
        if (wrote(key)) await remove(key);
      },
    };
  }
}
