import type { GameId } from '../../domain/shared/game-id';
import type { Score } from '../../domain/shared/score';
import type { ProgressOwner } from './progress-owner';

// The saved game of one game on one board figure (#529): the pending score of a game in
// progress, kept apart from `GameProgress`, one record per owner.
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
  // Writes `pendingScore` as the record of the game of the turn.
  keep(owner: ProgressOwner, pendingScore: Score): Promise<void>;
  // Removes the record.
  remove(owner: ProgressOwner): Promise<void>;
  // Removes the record only when the game of the turn wrote it.
  removeOwn(owner: ProgressOwner): Promise<void>;
}

// The read of the pending scores. `LoadProgress` needs no other part of the saved games (ISP).
export interface PendingScores {
  // The pending score of each saved game of the game `gameId` of `owner`, on any board figure.
  // A record that cannot be read gives no score.
  pendingScoresOf(owner: ProgressOwner, gameId: GameId): Promise<readonly Score[]>;
}
