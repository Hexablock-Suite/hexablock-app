import type { PlayedCopy } from '../application/ports/game-repository';
import type { ProgressOwner } from '../application/ports/progress-owner';
import type {
  ContinuableSavedGame,
  ReadRecord,
  SavedGame,
  SavedGameTurn,
  SavedPlay,
} from '../application/ports/saved-game';
import type { BoardSnapshot, BoardState } from '../domain/engine/board/board-state';
import type { Cloneable } from '../domain/engine/cloneable';
import type { RandomDraw } from '../domain/engine/random/random-draw';
import type { GameEngine } from '../domain/engine/turn/game-engine';
import type { GameId } from '../domain/shared/game-id';
import type { LevelDefinition } from '../domain/progress/level-definition';
import type { Score } from '../domain/shared/score';
import type { TopologyId } from '../domain/shared/topology-id';
import { onlyValue } from './delivered';
import { InMemoryGameRepository } from './in-memory-game-repository';
import type { KeyValueStore } from './key-value-store';
import type { MoveCodec } from './move-codec';
import {
  levelNamedIn,
  pendingScoreIn,
  savedGameKey,
  savedGameText,
  savedPlayIn,
} from './saved-game-record';

// The repository of the running game of one game on a device with a local store (#529 to #531,
// classes.md decision 10). It keeps the running game in memory, as its parent does, and it
// implements `SavedGame` and `ContinuableSavedGame`, its other roles, over the `KeyValueStore`:
// one record per owner, for its one game and board figure (`saved-game-record.ts`). `codec` turns
// the moves of the game into the data of the record, so this class names no variant.
// The record of a level holds the played copy that the repository keeps with the running game.
// The turns run in one queue, one after the other, so no write passes an earlier one.
// It remembers in memory which game wrote or continues each record. So a record of no game of
// that memory for the running game, also each record that an earlier run of the app wrote and no
// game continues, is the record of a left game.
export class LocalGameRepository<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
>
  extends InMemoryGameRepository<TCell, TCoord, TMove, TState>
  implements SavedGame, ContinuableSavedGame<TCell, TCoord, TMove, TState>
{
  // The game that wrote or continues the record of each key in this run of the app.
  private readonly writers = new Map<string, GameEngine<TCell, TCoord, TMove, TState>>();
  // The end of the last turn.
  private lastTurn: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly store: KeyValueStore,
    private readonly figure: TopologyId,
    private readonly gameId: GameId,
    private readonly codec: MoveCodec<TMove>,
  ) {
    super();
  }

  inTurn<T>(work: (turn: SavedGameTurn) => Promise<T>): Promise<T> {
    const turn = this.turnOf(this.current());
    return this.queued(() => work(turn));
  }

  savedPlayOf(owner: ProgressOwner): Promise<ReadRecord<TMove> | undefined> {
    return this.queued(async () => {
      const text = await this.store.get(this.keyOf(owner));
      return text === undefined ? undefined : () => savedPlayIn(text, this.codec);
    });
  }

  continueWith(
    owner: ProgressOwner,
    game: GameEngine<TCell, TCoord, TMove, TState>,
    played: PlayedCopy,
  ): void {
    this.replace(game, played);
    this.writers.set(this.keyOf(owner), game);
  }

  // Runs `work` after every earlier turn ends, whatever its result.
  private queued<T>(work: () => Promise<T>): Promise<T> {
    const run = this.lastTurn.then(work);
    this.lastTurn = run.catch(() => undefined);
    return run;
  }

  private keyOf(owner: ProgressOwner): string {
    return savedGameKey(owner, this.figure, this.gameId);
  }

  // The turn of the game `game`, which is `undefined` when no game runs. It reads how the game
  // was played, its level copy and its time at once, because the game can move on before the
  // turn writes.
  private turnOf(game: GameEngine<TCell, TCoord, TMove, TState> | undefined): SavedGameTurn {
    const play =
      game === undefined ? undefined : playOf(game, this.playedCopyOf(game.levelOfMatch())?.level);
    const wrote = (key: string) => game !== undefined && this.writers.get(key) === game;
    const remove = async (key: string) => {
      await this.store.remove(key);
      this.writers.delete(key);
    };
    return {
      leftScore: async (owner) => {
        const key = this.keyOf(owner);
        if (wrote(key)) return undefined;
        const text = await this.store.get(key);
        return text === undefined ? undefined : pendingScoreIn(text);
      },
      keep: async (owner: ProgressOwner, pendingScore?: Score) => {
        if (game === undefined || play === undefined) {
          throw new RangeError('No game runs, so there is no game to save.');
        }
        const key = this.keyOf(owner);
        await this.store.set(key, savedGameText(play(), this.codec, pendingScore));
        this.writers.set(key, game);
      },
      remove: (owner) => remove(this.keyOf(owner)),
      removeOwn: async (owner) => {
        const key = this.keyOf(owner);
        if (wrote(key)) await remove(key);
      },
      removeRestarted: async (owner) => {
        const key = this.keyOf(owner);
        if (game === undefined || wrote(key)) return;
        const text = await this.store.get(key);
        if (text !== undefined && namesLevelOf(text, game)) await remove(key);
      },
    };
  }
}

// Whether the record `text` holds the level of `game`, or no level when `game` plays none.
function namesLevelOf<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
>(text: string, game: GameEngine<TCell, TCoord, TMove, TState>): boolean {
  const named = levelNamedIn(text);
  if (named === undefined) return false;
  const playing = game.levelOfMatch();
  if (named.levelId === undefined) return playing === undefined;
  return playing !== undefined && named.levelId.equals(playing);
}

// How `game` of the level copy `level` was played until now, with its time and the check values
// of its record. It reads the game at once and gives the saved play on a later call, which throws
// when no draw started the game.
function playOf<TCell, TCoord, TMove, TState extends BoardState<TCell, TCoord> & Cloneable<TState>>(
  game: GameEngine<TCell, TCoord, TMove, TState>,
  level: LevelDefinition | undefined,
): () => SavedPlay<TMove> {
  const [draw, actions] = onlyValue<[RandomDraw | undefined, SavedPlay<TMove>['actions']]>((keep) =>
    game.deliverTo({ receive: (...play) => keep(play) }),
  );
  const photo = game.snapshot() as BoardSnapshot<TCell, TCoord>;
  const moves = photo.moveCount();
  const elapsedTime = game.elapsedTime();
  const check = {
    score: photo.scoreSoFar(),
    occupiedSpaces: photo.boardCopy().occupiedCells().length,
    ...(moves === undefined ? {} : { moves }),
    ...(level === undefined ? {} : { level }),
    ...(elapsedTime === undefined ? {} : { elapsedTime }),
  };
  return () => {
    if (draw === undefined)
      throw new RangeError('No draw started the game, so it cannot be saved.');
    return { draw, actions, ...check };
  };
}
