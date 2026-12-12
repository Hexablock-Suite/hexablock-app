import type { BoardState } from '../board/board-state';
import type { Outcome } from '../events/outcome';
import { Resolution } from './resolution';

// The coordinate type of the board of a state type, as `SnapshotOf` gives its photo type.
// So `IGameRules` answers spaces and keeps two type parameters (classes.md decision 16).
export type SpaceOf<TState> =
  TState extends BoardState<infer _TCell, infer TCoord> ? TCoord : never;

// Strategy (D1): the rules of one variant. `GameEngine` depends only on this interface.
// It declares only the members that a caller needs (ISP, classes.md decision 21, issue #413).
// `GameEngine` calls `playTurn()`. `validMoves()` stays, because the rules define
// the valid moves (statement §3.1, classes.md decision 33). `GameEngine.accepts()` calls
// `accepts()`, which asks about one move and plays nothing, for the preview of a drag (#291).
// `GameEngine.spacesClearedBy()` calls `spacesClearedBy()`, so the same preview marks the spaces
// that the move would clear and repeats no rule (#825).
// `playTurn()` returns a `Resolution`, which holds no state: the caller reads
// the state that it gave. The rules read a state through its photo (`snapshot()`) and through
// its queries with business names, and they change it only through its business methods.
// No type parameter names a cell or a coordinate (classes.md decision 16): `SpaceOf` reads the
// coordinate type from the state type.
export interface IGameRules<TMove, TState> {
  // The valid moves, one at a time, as a lazy sequence (classes.md decision 33).
  validMoves(state: TState): Iterable<TMove>;
  playTurn(state: TState, move: TMove): Resolution;
  // Whether `playTurn()` would accept `move` on `state`. It changes neither the state nor a clock.
  accepts(state: TState, move: TMove): boolean;
  // The spaces that `playTurn()` would clear for `move` on `state`, each one once. It is empty for
  // a move that the rules reject, and for a variant that marks no cleared space in its preview.
  // It changes no clock. It can change `state`, so the caller gives a copy.
  spacesClearedBy(state: TState, move: TMove): readonly SpaceOf<TState>[];
}

// Template Method (D13, classes.md decision 21). `playTurn()` fixes the order of the turn.
// Each variant rules class extends this class and writes the abstract steps.
// The steps are protected, so only the template method calls them (issue #413).
// The state has identity, so `apply()` changes it in place and returns the same object.
export abstract class BaseGameRules<TMove, TState> implements IGameRules<TMove, TState> {
  playTurn(state: TState, move: TMove): Resolution {
    if (!this.isValid(state, move)) return Resolution.rejected();
    const next = this.apply(state, move);
    const resolution = this.resolve(next);
    // A move that `resolve()` rejects ends no game, so `evaluate()` does not run.
    if (!resolution.wasAccepted()) return resolution;
    return resolution.evaluated(this.evaluate(next));
  }

  // The question of `playTurn()` with no turn: the first step, `isValid()`, which only reads the
  // state. No variant rejects a move in `resolve()`, so the answer is the answer of the turn.
  accepts(state: TState, move: TMove): boolean {
    return this.isValid(state, move);
  }

  // No space by default. A variant whose preview marks the cleared spaces overrides it (#825).
  spacesClearedBy(_state: TState, _move: TMove): readonly SpaceOf<TState>[] {
    return [];
  }

  // The end condition «no valid move» of Lines, Sort and Merge (classes.md decision 33).
  // It asks the lazy generator for the first move and stops there,
  // so it never builds the full list of moves.
  protected noValidMove(state: TState): boolean {
    for (const _move of this.validMoves(state)) return false;
    return true;
  }

  // Each variant writes it as a generator
  // that yields one valid move at a time.
  abstract validMoves(state: TState): Iterable<TMove>;
  protected abstract isValid(state: TState, move: TMove): boolean;
  protected abstract apply(state: TState, move: TMove): TState;
  protected abstract resolve(state: TState): Resolution;
  protected abstract evaluate(state: TState): Outcome;
}
