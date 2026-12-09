import type { BoardState } from '../../domain/engine/board/board-state';
import type { Cloneable } from '../../domain/engine/cloneable';
import type { PlayedAction } from '../../domain/engine/turn/played-action';
import type { RandomDraw } from '../../domain/engine/random/random-draw';
import type { GameEngine } from '../../domain/engine/turn/game-engine';
import type { LevelDefinition } from '../../domain/progress/level-definition';
import type { LevelId } from '../../domain/progress/level-id';
import type { ElapsedTime } from '../../domain/shared/elapsed-time';
import type { GameId } from '../../domain/shared/game-id';
import type { Moves } from '../../domain/shared/moves';
import type { Score } from '../../domain/shared/score';
import type { PlayedCopy } from './game-repository';
import type { ProgressOwner } from './progress-owner';

// The saved game of one game on one board figure (#529 to #531): how a game in progress was
// played, kept apart from `GameProgress`, one record per owner. The record of a game with no
// levels also holds its pending score, and the record of a level holds the copy of the level that
// the player played and its time.
// It is never sent to the backend (SAV-07).
// It is a second role of the one repository of the running game (classes.md decision 10),
// in the shape of `AnonymousProgress`. Each repository means one game and figure, so the owner
// finds the record, and no caller needs a `MatchId`.
// `LocalGameRepository` of layer 3 implements it over `KeyValueStore`.
// A sign-in moves the saved game of the anonymous owner to an account through the turn (SAV-17,
// #532): `AnonymousAdoption` decides, and the turn only copies and removes.
export interface SavedGame {
  // Runs `work` in the next turn of the saved game, after every earlier turn ends, whatever its
  // result. A call takes its place at once, so the writes of a record keep the order of the
  // actions. The turn is about the game that runs at the call.
  // It rejects with what `work` throws.
  inTurn<T>(work: (turn: SavedGameTurn) => Promise<T>): Promise<T>;
}

// What one turn can do with the record of an owner. The port only stores and translates: layer 2
// decides which record is the record of a left game and which record goes (#627, SAV-08, SAV-14).
export interface SavedGameTurn {
  // Whether the game of the turn wrote the record of `owner`, or continues it, in this run of the
  // app. A record of no such game is the record of a left game, also each record that an earlier
  // run wrote. It reads no store, so a record that the game wrote needs no read to be known.
  wroteRecordOf(owner: ProgressOwner): boolean;
  // What the record of `owner` holds, or `undefined` when no record exists.
  // It rejects when the record cannot be read, so no caller writes over a score that it cannot see.
  recordOf(owner: ProgressOwner): Promise<StoredRecord | undefined>;
  // Writes the record of the game of the turn: how that game was played until the call, the copy
  // of its level and its time of play at the call, and `pendingScore` for a game with no levels.
  // It rejects when no game ran at the call.
  keep(owner: ProgressOwner, pendingScore?: Score): Promise<void>;
  // Removes the record.
  remove(owner: ProgressOwner): Promise<void>;
  // Writes the text of the record of `from` as the record of `to`, over any record of `to`, and
  // keeps the record of `from`. The game that wrote the record of `from` in this run of the app
  // writes the record of `to` too. It writes nothing when `from` has no record, and it reads no
  // game, so it needs no running game. It rejects when the record cannot be read or written.
  // Layer 2 decides when to call it and which record goes (SAV-17, #532).
  copy(from: ProgressOwner, to: ProgressOwner): Promise<void>;
}

// The parts of a record that a rule of layer 2 reads, whatever the version of the record.
export interface StoredRecord {
  // The pending score. It is missing when the record holds no valid pending score.
  readonly pendingScore?: Score;
  // The level that the record names. It is missing when the record names no readable level.
  readonly level?: RecordedLevel;
}

// The level of a record. A record with no level copy, the record of a game with no levels, has no
// level id.
export interface RecordedLevel {
  readonly levelId?: LevelId;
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
  // The copy of the level that the player played, only for a game of a level (SAV-12).
  readonly level?: LevelDefinition;
  // The time of play at the write, only for a timed game (SAV-13).
  readonly elapsedTime?: ElapsedTime;
}

// A record that was read and not yet understood. It gives the saved play, and throws when the
// record is no record that this app can continue: no JSON, another version, or a part that names
// no value. So a read that fails and a bad record stay apart (SAV-15, #620).
export type ReadRecord<TMove> = () => SavedPlay<TMove>;

// The role of the repository of the running game that continues a saved game (#530).
// `FindSavedGame` and `ContinueSavedGame` need it.
export interface ContinuableSavedGame<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
> {
  // The record of `owner`, after every earlier turn ends, or `undefined` when no record exists.
  // It rejects only when the record cannot be read.
  savedPlayOf(owner: ProgressOwner): Promise<ReadRecord<TMove> | undefined>;
  // Saves `game` as the running game with its played copy, in place of the old one, as the game
  // that continues the record of `owner`. So that record is its own record, and no step takes it
  // for the record of a left game.
  continueWith(
    owner: ProgressOwner,
    game: GameEngine<TCell, TCoord, TMove, TState>,
    played: PlayedCopy,
  ): void;
}

// The saved games of the device, one for each game and board figure (SAV-17, #532). The sign-in
// reaches them through this port, because each one belongs to the repository of one game and one
// figure.
export interface DeviceSavedGames {
  // Each saved game of the device, once. It can build the repository of a game that nobody opened.
  all(): readonly SavedGame[];
}

// The read of the pending scores. `LoadProgress` needs no other part of the saved games (ISP).
export interface PendingScores {
  // The pending score of each saved game of the game `gameId` of `owner`, on any board figure.
  // A record that cannot be read gives no score.
  pendingScoresOf(owner: ProgressOwner, gameId: GameId): Promise<readonly Score[]>;
}
