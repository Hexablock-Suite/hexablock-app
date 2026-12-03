import type { BoardState } from '../../domain/engine/board/board-state';
import type { Cloneable } from '../../domain/engine/cloneable';
import type { PlayedAction } from '../../domain/engine/turn/played-action';
import type { RandomDraw } from '../../domain/engine/random/random-draw';
import type { GameEngine } from '../../domain/engine/turn/game-engine';
import type { GameId } from '../../domain/shared/game-id';
import type { Moves } from '../../domain/shared/moves';
import type { Score } from '../../domain/shared/score';
import type { PlayedCopy } from './game-repository';
import type { ProgressOwner } from './progress-owner';

// The saved game of one game on one board figure (#529, #530): how a game in progress was
// played and its pending score, kept apart from `GameProgress`, one record per owner.
// It is never sent to the backend (SAV-07).
// It is a second role of the one repository of the running game (classes.md decision 10),
// in the shape of `AnonymousProgress`. Each repository means one game and figure, so the owner
// finds the record, and no caller needs a `MatchId`.
// `LocalGameRepository` of layer 3 implements it over `KeyValueStore`.
export interface SavedGame {
  // Runs `work` in the next turn of the saved game, after every earlier turn ends, whatever its
  // result. A call takes its place at once, so the writes of a record keep the order of the
  // actions. The turn is about the game that runs at the call.
  // It rejects with what `work` throws.
  inTurn<T>(work: (turn: SavedGameTurn) => Promise<T>): Promise<T>;
}

// What one turn can do with the record of an owner.
export interface SavedGameTurn {
  // The pending score of a record that the game of the turn did not write: the score of a left
  // game, which can be missing from the progress. It gives `undefined` when no record exists,
  // when the game of the turn wrote it, or when it holds no valid pending score.
  // It rejects when the record cannot be read, so no caller writes over a score that it cannot see.
  leftScore(owner: ProgressOwner): Promise<Score | undefined>;
  // Writes the record of the game of the turn: how that game was played until the call, and
  // `pendingScore`. It rejects when no game ran at the call.
  keep(owner: ProgressOwner, pendingScore: Score): Promise<void>;
  // Removes the record.
  remove(owner: ProgressOwner): Promise<void>;
  // Removes the record only when the game of the turn wrote it.
  removeOwn(owner: ProgressOwner): Promise<void>;
}

// How a saved game was played, as its record holds it (#530): the draw that started the game,
// each accepted action in order, and the check values of the game at the end of those actions.
export interface SavedPlay<TMove> {
  readonly draw: RandomDraw;
  readonly actions: readonly PlayedAction<TMove>[];
  readonly score: Score;
  readonly occupiedSpaces: number;
  // The moves, only for a game that counts them.
  readonly moves?: Moves;
}

// The role of the repository of the running game that continues a saved game (#530).
// `FindSavedGame` and `ContinueSavedGame` need it.
export interface ContinuableSavedGame<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
> {
  // The saved play of the record of `owner`, after every earlier turn ends, or `undefined` when
  // no record exists. It rejects when the record cannot be read, and when it is no record that
  // this app can continue: no JSON, another version, or a part that names no value.
  savedPlayOf(owner: ProgressOwner): Promise<SavedPlay<TMove> | undefined>;
  // Saves `game` as the running game with its played copy, in place of the old one, as the game
  // that continues the record of `owner`. So that record is its own record, and no step takes it
  // for the record of a left game.
  continueWith(
    owner: ProgressOwner,
    game: GameEngine<TCell, TCoord, TMove, TState>,
    played: PlayedCopy,
  ): void;
}

// The read of the pending scores. `LoadProgress` needs no other part of the saved games (ISP).
export interface PendingScores {
  // The pending score of each saved game of the game `gameId` of `owner`, on any board figure.
  // A record that cannot be read gives no score.
  pendingScoresOf(owner: ProgressOwner, gameId: GameId): Promise<readonly Score[]>;
}
