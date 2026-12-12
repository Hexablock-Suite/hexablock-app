// The undo capabilities of statement §3.2 (classes.md decisions 3, 4 and 27).
// The root asks them in `undo()`, `redo()`, `canUndo()` and `canRedo()`, and it hands out
// neither of them. So a use case asks the root and never reads a history (issue #234).
// They stay two interfaces, because a variant can undo and never redo (ISP).

// The command as its history knows it (statement §3.3, classes.md decision 34, issue #838).
// `undo()` takes the move of the command back, and `redo()` gives it back again.
// It has no `execute()`: the engine executes a command before the history gets it.
// `MoveCommand` of `turn/` implements it. `history/` imports nothing of `turn/`, and this
// interface names no photo, so no history can read one.
export interface UndoableCommand {
  undo(): void;
  redo(): void;
}

// The history that the root depends on (DIP, issue #414). It declares the five members
// that the root calls: `record()` keeps the command of a saved turn, `clear()` forgets
// every command, `canUndo()` and `undo()` take the last move back, and `redoable()` gives
// the redo of a history that can redo. `MoveHistory` implements it.
export interface IUndoable {
  record(command: UndoableCommand): void;
  clear(): void;
  canUndo(): boolean;
  undo(): void;
  redoable(): IRedoable | undefined;
}

export interface IRedoable {
  canRedo(): boolean;
  redo(): void;
}
