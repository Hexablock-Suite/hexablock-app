import type { Resolution } from './resolution';

// One accepted action of a game: a move, an undo or a redo (#530, classes.md decision 61).
// The root keeps its actions in order, so a game with the same draw can play them again.
// Logging commands to apply them again is a known use of the Command pattern. An action is not a
// `MoveCommand` (decision 34): it holds no photo, and it plays on a new game through the public
// methods of the root. `MoveCommand` plays its move once and then gives its photos back.
// Each action is immutable: it never changes.
export interface PlayedAction<TMove> {
  // Plays the action on `game`. A game that refuses it throws a RangeError.
  playOn(game: Playable<TMove>): void;
  // Gives the action to `receiver`. It returns nothing. Only an adapter of the edge calls it
  // (rule R-no-delivery-call).
  deliverTo(receiver: ActionReceiver<TMove>): void;
}

// The receiver of the data of an action: one call for its kind.
export interface ActionReceiver<TMove> {
  receiveMove(move: TMove): void;
  receiveUndo(): void;
  receiveRedo(): void;
}

// The part of a game that an action plays on.
export interface Playable<TMove> {
  tryPlay(move: TMove): Resolution;
  undo(): void;
  redo(): void;
}

// A move of the player.
export class PlayedMove<TMove> implements PlayedAction<TMove> {
  constructor(private readonly move: TMove) {
    Object.freeze(this);
  }

  // A game never saves the move that ends it, so a replay refuses that move too.
  playOn(game: Playable<TMove>): void {
    const turn = game.tryPlay(this.move);
    if (!turn.wasAccepted()) throw new RangeError('The rules reject a saved move.');
    if (turn.endsTheGame()) throw new RangeError('A saved move ends the game.');
  }

  deliverTo(receiver: ActionReceiver<TMove>): void {
    receiver.receiveMove(this.move);
  }
}

// An undo of the player.
export class PlayedUndo<TMove> implements PlayedAction<TMove> {
  playOn(game: Playable<TMove>): void {
    game.undo();
  }

  deliverTo(receiver: ActionReceiver<TMove>): void {
    receiver.receiveUndo();
  }
}

// A redo of the player.
export class PlayedRedo<TMove> implements PlayedAction<TMove> {
  playOn(game: Playable<TMove>): void {
    game.redo();
  }

  deliverTo(receiver: ActionReceiver<TMove>): void {
    receiver.receiveRedo();
  }
}
