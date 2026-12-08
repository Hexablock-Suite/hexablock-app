import type { ValueReceiver } from '../../shared/value-receiver';

// The result of a turn for the game as a whole (classes.md decision 45, issue #207).
// It is a value object with a closed set of three instances: `playing`, `victory` and `gameOver`.
// Each value has one shared instance, which is frozen. `equals()` compares two outcomes
// by name, so it holds without the one instance. No code compares a text to know an outcome.
// A JSON body keeps the text. `of()` turns a text into its outcome and refuses an unknown text.
// The text is private (issue #237). `deliverTo()` gives it to a receiver, and no operation
// returns it. Only an adapter of the edge calls `deliverTo()`: the domain and the use cases
// call `equals()` and `endsTheGame()`.
export class Outcome {
  static readonly playing = new Outcome('playing');
  static readonly victory = new Outcome('victory');
  static readonly gameOver = new Outcome('game-over');

  // The closed set by its texts. A `Map` has no inherited keys,
  // so a text such as `constructor` names no outcome.
  private static readonly byName: ReadonlyMap<string, Outcome> = new Map(
    [Outcome.playing, Outcome.victory, Outcome.gameOver].map((outcome) => [outcome.name, outcome]),
  );

  private constructor(private readonly name: string) {
    // `private` holds only at compile time. The set exists after the last instance,
    // so the constructor refuses every later call.
    if (Outcome.byName !== undefined) throw new RangeError('The set of outcomes is closed.');
    Object.freeze(this);
  }

  // The outcome that a text names. An unknown text throws a RangeError.
  static of(name: string): Outcome {
    const found = Outcome.byName.get(name);
    if (found === undefined) throw new RangeError(`Unknown outcome: ${name}.`);
    return found;
  }

  // Two outcomes are equal when they hold the same name.
  equals(other: Outcome): boolean {
    return this.name === other.name;
  }

  // Tells if the game ends with this outcome. Only `playing` keeps the game.
  endsTheGame(): boolean {
    return !this.equals(Outcome.playing);
  }

  // Gives the text of the outcome, as a JSON body holds it, to `receiver`. It returns nothing.
  deliverTo(receiver: ValueReceiver<string>): void {
    receiver.receive(this.name);
  }
}
