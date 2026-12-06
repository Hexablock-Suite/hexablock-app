import type { GamePhase } from './game-phase';
import { Outcome } from '../events/outcome';
import { Score } from '../../shared/score';

// The result of one turn: whether the rules accepted the move, the outcome that `evaluate()` gave
// and the points that the scoring added in the turn (#294). It holds no state (classes.md
// decision 26). The rules build it with no points, and `GameEngine` adds the points of the
// scoring with `scored()`, so a screen never subtracts two scores to show the points of a move.
// The rules change the state in place, so the engine reads the state that it gave to the rules.
// It is a value object (classes.md decision 26). It is immutable and it has no identity.
// `equals()` compares the three values. It asks the outcome and the points for their own
// `equals()`.
// Both fields are private (issue #240). A reader asks a query with a business name.
export class Resolution {
  private constructor(
    private readonly accepted: boolean,
    private readonly outcome: Outcome,
    private readonly points: Score = Score.of(0),
  ) {}

  // The rules refused the move, so the state does not change.
  static rejected(): Resolution {
    return new Resolution(false, Outcome.playing);
  }

  // The rules applied and resolved the move. `evaluate()` has not run yet.
  static resolved(): Resolution {
    return new Resolution(true, Outcome.playing);
  }

  // Only an accepted move gets an outcome. A rejected move ends no game.
  evaluated(outcome: Outcome): Resolution {
    if (!this.accepted) throw new RangeError('A rejected resolution cannot be evaluated.');
    return new Resolution(this.accepted, outcome, this.points);
  }

  // The same resolution with `points`, the points that the scoring added in the turn (#294).
  // Only an accepted move scores: a rejected move adds no point.
  scored(points: Score): Resolution {
    if (!this.accepted) throw new RangeError('A rejected resolution cannot score.');
    return new Resolution(this.accepted, this.outcome, points);
  }

  // Tells if the rules accepted the move.
  wasAccepted(): boolean {
    return this.accepted;
  }

  // Tells if the turn ends the game. A rejected move has the outcome `playing`, so it ends none.
  endsTheGame(): boolean {
    return this.outcome.endsTheGame();
  }

  // The phase that follows the turn, when the game was in `phase` during the turn.
  // The phase reads the outcome, so the reader never takes it out of the resolution.
  phaseAfter(phase: GamePhase): GamePhase {
    return phase.after(this.outcome);
  }

  // The outcome that the turn leads to. Two readers need the value itself:
  // the `GameEnded` event that `GameEngine` builds carries it,
  // and `ApplyMove` puts it in `MoveResult` (classes.md decisions 26 and 29).
  leadsTo(): Outcome {
    return this.outcome;
  }

  // The points that the scoring added in the turn (#294). A rejected move and a move that
  // scores nothing give 0. `ApplyMove` puts them in `MoveResult`, so the screen shows the points
  // of the move with no subtraction of two scores.
  pointsOfTurn(): Score {
    return this.points;
  }

  // Two resolutions are equal when the three values match.
  equals(other: Resolution): boolean {
    return (
      this.accepted === other.accepted &&
      this.outcome.equals(other.outcome) &&
      this.points.equals(other.points)
    );
  }
}
