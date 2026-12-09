import { Outcome } from '../events/outcome';

// State (statement §3.3, D2): the phase of one game. Each phase is one class.
// A phase holds no data, so each class has one shared instance.
// The menu is navigation in the presentation layer, so no menu phase exists (D14).
// A phase keeps its name private. It names itself only in the error of a refusal.
export interface GamePhase {
  canPlay(): boolean;
  // The phase of a turn that begins now: the resolving phase, where no other move is accepted.
  // Throws a RangeError that names the phase when the phase accepts no move.
  beginTurn(): GamePhase;
  // The phase that the game takes back when a turn gives no move: a rejected move, or an error
  // inside the turn. A phase with no turn to abandon stays as it is.
  abandonTurn(): GamePhase;
  // Throws a RangeError that names the phase when the phase accepts no undo.
  checkAcceptsUndo(): void;
  // The phase that follows a resolved turn.
  after(outcome: Outcome): GamePhase;
  pause(): GamePhase;
  resume(): GamePhase;
}

// The phase asks each outcome of the closed set with `equals()`. It reads no text
// (classes.md decision 45). It calls no method of `outcome`, so a cast value reaches the error.
// The error carries that value as its `cause`, and the edge delivers its text (issue #237).
function phaseOf(outcome: Outcome): GamePhase {
  if (Outcome.playing.equals(outcome)) return PlayingPhase.instance;
  if (Outcome.victory.equals(outcome)) return VictoryPhase.instance;
  if (Outcome.gameOver.equals(outcome)) return GameOverPhase.instance;
  // A value outside the closed set of `Outcome` reaches this line only through a cast.
  throw new RangeError('Unknown outcome.', { cause: outcome });
}

export class PlayingPhase implements GamePhase {
  static readonly instance = new PlayingPhase();
  private constructor() {}
  canPlay(): boolean {
    return true;
  }
  beginTurn(): GamePhase {
    return ResolvingPhase.instance;
  }
  abandonTurn(): GamePhase {
    return this;
  }
  checkAcceptsUndo(): void {
    // The playing phase accepts every undo.
  }
  after(outcome: Outcome): GamePhase {
    return phaseOf(outcome);
  }
  pause(): GamePhase {
    return PausedPhase.instance;
  }
  resume(): GamePhase {
    return this;
  }
}

// A phase that accepts no move and no undo. Only this class reads the name of the phase.
abstract class RefusingPhase implements GamePhase {
  protected constructor(private readonly name: string) {}
  canPlay(): boolean {
    return false;
  }
  beginTurn(): GamePhase {
    throw new RangeError(`The game cannot accept a move in the ${this.name} phase.`);
  }
  abandonTurn(): GamePhase {
    return this;
  }
  checkAcceptsUndo(): void {
    throw new RangeError(`The game cannot accept an undo in the ${this.name} phase.`);
  }
  abstract after(outcome: Outcome): GamePhase;
  abstract pause(): GamePhase;
  abstract resume(): GamePhase;
}

// The engine applies and resolves a move. No other move is accepted until it ends.
export class ResolvingPhase extends RefusingPhase {
  static readonly instance = new ResolvingPhase();
  private constructor() {
    super('resolving');
  }
  after(outcome: Outcome): GamePhase {
    return phaseOf(outcome);
  }
  // The turn ends with no move, so the game plays again.
  abandonTurn(): GamePhase {
    return PlayingPhase.instance;
  }
  pause(): GamePhase {
    return this;
  }
  resume(): GamePhase {
    return this;
  }
}

export class PausedPhase extends RefusingPhase {
  static readonly instance = new PausedPhase();
  private constructor() {
    super('paused');
  }
  after(): GamePhase {
    return this;
  }
  pause(): GamePhase {
    return this;
  }
  resume(): GamePhase {
    return PlayingPhase.instance;
  }
}

// An ended phase never changes again.
abstract class EndedPhase extends RefusingPhase {
  after(): GamePhase {
    return this;
  }
  pause(): GamePhase {
    return this;
  }
  resume(): GamePhase {
    return this;
  }
}

export class GameOverPhase extends EndedPhase {
  static readonly instance = new GameOverPhase();
  private constructor() {
    super('game-over');
  }
}

export class VictoryPhase extends EndedPhase {
  static readonly instance = new VictoryPhase();
  private constructor() {
    super('victory');
  }
}
