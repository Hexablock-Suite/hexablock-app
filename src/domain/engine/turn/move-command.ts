import type { UndoableCommand } from '../history/undo-capabilities';
import type { Resolution } from './resolution';

// The receiver of a `MoveCommand`: the two operations of a game that a command calls.
// `playTurn()` plays one move. For an accepted move, it gives the photos of the state before
// and after the move to `keep`. `restore()` makes the game take a photo back.
// `GameEngine` gives a command a private object of this type, so neither operation is public.
export interface ReversibleGame<TMove, TMemento> {
  playTurn(move: TMove, keep: (before: TMemento, after: TMemento) => void): Resolution;
  restore(memento: TMemento): void;
}

// Command (statement §3.3) with its Memento (classes.md decision 34).
// One command is one move of a game. `GameEngine.tryPlay()` creates it before the turn and calls
// `execute()`, which plays the move and keeps two photos: the state before and after the move.
// `undo()` gives back the photo before the move, and `redo()` gives back the photo after it
// (issue #178). So an undo and then a redo give back the same board.
// The photos are Mementos (`BoardState.snapshot()`). They are immutable, so the command keeps
// them as they are. Only this class reads them.
// `TMemento` is the type of the photo. The engine binds it to `SnapshotOf<TState>`.
// The class differs from the plain card of the pattern in two points (issue #838):
// - A redo restores the photo and does not call `execute()` again. A second execution would
//   record the events of the move again, so an achievement could count twice. It would also add
//   a second `PlayedMove` to the saved actions.
// - `UndoableCommand`, the interface that the history knows, has no `execute()`. The engine
//   executes a command before the history gets it.
export class MoveCommand<TMove, TMemento> implements UndoableCommand {
  private photos: { before: TMemento; after: TMemento } | undefined;

  constructor(
    private readonly move: TMove,
    private readonly game: ReversibleGame<TMove, TMemento>,
  ) {}

  execute(): Resolution {
    return this.game.playTurn(this.move, (before, after) => {
      this.photos = { before, after };
    });
  }

  undo(): void {
    this.game.restore(this.keptPhotos().before);
  }

  redo(): void {
    this.game.restore(this.keptPhotos().after);
  }

  // A command has no photos before `execute()`, after a rejected move and after a turn that throws.
  private keptPhotos(): { before: TMemento; after: TMemento } {
    if (this.photos === undefined) {
      throw new RangeError('The command has played no move, so it has no photo to give back.');
    }
    return this.photos;
  }
}
