/** @jest-environment node */
import { ElapsedTime } from '../../../src/domain/shared/elapsed-time';
import { Score } from '../../../src/domain/shared/score';
import { GameEngine } from '../../../src/domain/engine/turn/game-engine';
import { GameId } from '../../../src/domain/shared/game-id';
import { LevelTimer } from '../../../src/domain/engine/turn/level-timer';
import { Outcome } from '../../../src/domain/engine/events/outcome';
import type { IScoringPolicy } from '../../../src/domain/engine/turn/scoring-policy';
import { TimedRulesDecorator } from '../../../src/domain/engine/turn/timed-rules-decorator';
import { fakeCell, type FakeCell } from '../../support/engine/fake-cell';
import {
  emptyState,
  FakeRules,
  OnePointScoring,
  type FakeMove,
  type FakeState,
  type FakeSnapshot,
} from '../../support/engine/fake-game';
import { ManualClock } from '../../support/engine/manual-clock';
import { phaseShownBy } from '../../support/engine/phase-name';
import { square, squareTopology, type SquareCoord } from '../../support/engine/square-topology';
import { MATCH_ID } from '../../support/engine/match-id';
import { TIMER_ID } from '../../support/engine/entity-ids';
import { delivered } from '../../support/engine/value-receiver';
import { playMove } from '../../support/engine/play-move';

// `TimedRulesDecorator` times a game around any rules (issue 157, classes.md decision 19, D14).
// `FakeRules` extends `BaseGameRules` and calls its own `evaluate()`, as a variant rules class does.
// A full board ends this fake game with `game-over`.

const moveAt = (col: number, row = 0): FakeMove => ({
  at: square(col, row),
  cell: fakeCell(col + 1),
});
const outsideTheBoard = moveAt(9);

// One second of play in each gap, so a wrong reading gives a wrong sum.
const SECOND = 1_000;

function timedGame(size = 2, scoring: IScoringPolicy<FakeState> = new OnePointScoring()) {
  const clock = new ManualClock();
  const timer = new LevelTimer(TIMER_ID, clock);
  // The root holds the same timer as the decorator, as `GameFactory` gives it (issue #234).
  const engine = new GameEngine(
    MATCH_ID,
    GameId.of('fake-game'),
    new TimedRulesDecorator(new FakeRules(), timer),
    scoring,
    undefined,
    timer,
  );
  engine.start(emptyState(size));
  return { clock, engine };
}

// A scoring that throws once, on the turn number `failing`, after the rules have run.
class ThrowsOnceOnTurn implements IScoringPolicy<FakeState> {
  private turns = 0;

  constructor(private readonly failing: number) {}

  score(_before: FakeSnapshot, _after: FakeSnapshot): Score {
    this.turns += 1;
    if (this.turns === this.failing) throw new Error('The scoring failed.');
    return Score.of(0);
  }
}

// A game that waits for its last move since one second. The scoring throws once on that move.
function gameWithAFailingLastMove() {
  const { clock, engine } = timedGame(2, new ThrowsOnceOnTurn(4));
  playMove(engine, moveAt(0));
  playMove(engine, moveAt(1));
  playMove(engine, moveAt(0, 1));
  clock.advance(SECOND);
  return { clock, engine, lastMove: moveAt(1, 1) };
}

// Plays the move whose scoring throws. turn-cycle.test.ts checks that the error goes out,
// so a case of this file reads only the time.
function failMove(
  engine: GameEngine<FakeCell, SquareCoord, FakeMove, FakeState>,
  move: FakeMove,
): void {
  try {
    playMove(engine, move);
  } catch {
    // The turn is not saved, and the game goes on.
  }
}

// The plain facts of a run: the filled keys, the score, the phase and the outcomes of the turns.
function factsOf(
  engine: GameEngine<FakeCell, SquareCoord, FakeMove, FakeState>,
  outcomes: Outcome[],
) {
  const state = engine.snapshot();
  return {
    cells: state
      .boardCopy()
      .occupiedCells()
      .map(([at, cell]) => [delivered(squareTopology.key(at)), cell.value]),
    score: state.scoreSoFar(),
    phase: phaseShownBy(engine, outsideTheBoard),
    outcomes,
  };
}

describe('the time of play around any rules', () => {
  it('should_read_zero_when_one_turn_starts_and_ends_the_game', () => {
    const { clock, engine } = timedGame(1);

    const outcome = playMove(engine, moveAt(0));
    clock.advance(SECOND);

    expect(outcome).toBe(Outcome.gameOver);
    expect(engine.elapsedTime()).toEqual(ElapsedTime.ofMs(0));
  });

  it('should_keep_the_timer_running_when_a_later_move_is_rejected', () => {
    const { clock, engine } = timedGame();
    playMove(engine, moveAt(0));
    clock.advance(SECOND);

    const turn = engine.tryPlay(outsideTheBoard);
    clock.advance(SECOND);

    expect(turn.wasAccepted()).toBe(false);
    expect(engine.elapsedTime()).toEqual(ElapsedTime.ofMs(2 * SECOND));
  });

  // A question plays no turn, so it does not move the clock (#291).
  it('should_keep_the_timer_running_when_the_game_is_asked_about_its_last_move', () => {
    const { clock, engine } = timedGame();
    playMove(engine, moveAt(0));
    playMove(engine, moveAt(1));
    playMove(engine, moveAt(0, 1));

    const accepted = engine.accepts(moveAt(1, 1));
    clock.advance(SECOND);

    expect(accepted).toBe(true);
    expect(engine.elapsedTime()).toEqual(ElapsedTime.ofMs(SECOND));
  });

  it('should_time_the_retried_turn_when_the_engine_rolls_back_the_last_turn', () => {
    const { clock, engine, lastMove } = gameWithAFailingLastMove();
    failMove(engine, lastMove);
    clock.advance(2 * SECOND);

    const retried = playMove(engine, lastMove);
    clock.advance(SECOND);

    // The rollback keeps the game going, so the end of the game is the retried turn.
    expect(retried).toBe(Outcome.gameOver);
    expect(phaseShownBy(engine, outsideTheBoard)).toBe('game-over');
    expect(engine.elapsedTime()).toEqual(ElapsedTime.ofMs(3 * SECOND));
  });

  // The turn that throws leaves the clock as it was before the turn (#866).
  it('should_keep_the_clock_running_when_the_scoring_throws_on_the_last_turn', () => {
    const { clock, engine, lastMove } = gameWithAFailingLastMove();

    failMove(engine, lastMove);
    clock.advance(2 * SECOND);

    expect(engine.elapsedTime()).toEqual(ElapsedTime.ofMs(3 * SECOND));
  });

  it('should_leave_the_pause_out_of_the_time_when_the_last_turn_throws_before_the_pause', () => {
    const { clock, engine, lastMove } = gameWithAFailingLastMove();
    failMove(engine, lastMove);
    engine.pause();
    clock.advance(5 * SECOND);
    engine.resume();

    playMove(engine, lastMove);

    expect(engine.elapsedTime()).toEqual(ElapsedTime.ofMs(SECOND));
  });

  it('should_keep_the_time_at_zero_when_the_scoring_throws_on_the_first_move', () => {
    const { clock, engine } = timedGame(2, new ThrowsOnceOnTurn(1));

    failMove(engine, moveAt(0));
    clock.advance(SECOND);

    expect(engine.elapsedTime()).toEqual(ElapsedTime.ofMs(0));
  });

  it('should_count_from_the_first_accepted_move_when_an_earlier_move_throws', () => {
    const { clock, engine } = timedGame(2, new ThrowsOnceOnTurn(1));
    failMove(engine, moveAt(0));
    clock.advance(5 * SECOND);

    playMove(engine, moveAt(0));
    clock.advance(2 * SECOND);

    expect(engine.elapsedTime()).toEqual(ElapsedTime.ofMs(2 * SECOND));
  });

  // A clock can give a fraction of a millisecond. An `ElapsedTime` is a whole number
  // of milliseconds, so the timer drops the fraction (issue #204).
  it('should_read_whole_milliseconds_when_the_clock_gives_a_fraction', () => {
    const { clock, engine } = timedGame();
    playMove(engine, moveAt(0));

    clock.advance(1_500.75);

    expect(engine.elapsedTime()).toEqual(ElapsedTime.ofMs(1_500));
  });

  it('should_read_zero_and_never_a_negative_time_when_the_clock_goes_back', () => {
    const { clock, engine } = timedGame();
    playMove(engine, moveAt(0));

    clock.advance(-SECOND);

    expect(engine.elapsedTime()).toEqual(ElapsedTime.ofMs(0));
  });

  it('should_play_the_same_game_as_the_inner_rules_when_the_rules_are_decorated', () => {
    const plain = new GameEngine(
      MATCH_ID,
      GameId.of('fake-game'),
      new FakeRules(),
      new OnePointScoring(),
    );
    plain.start(emptyState(1));
    const timed = timedGame(1);

    const plainOutcomes = [playMove(plain, moveAt(0))];
    const timedOutcomes = [playMove(timed.engine, moveAt(0))];

    expect(factsOf(timed.engine, timedOutcomes)).toEqual(factsOf(plain, plainOutcomes));
  });
});

// The root gives the time of play itself (issue #234, classes.md decisions 19 and 27).
describe('the time of play that the game gives', () => {
  it('should_give_the_time_of_its_timer_when_the_game_is_timed', () => {
    const { clock, engine } = timedGame();
    clock.advance(SECOND);
    playMove(engine, moveAt(0));
    clock.advance(2 * SECOND);

    expect(engine.elapsedTime()).toEqual(ElapsedTime.ofMs(2 * SECOND));
  });

  it('should_give_no_time_when_the_game_has_no_timer', () => {
    const engine = new GameEngine(
      MATCH_ID,
      GameId.of('fake-game'),
      new FakeRules(),
      new OnePointScoring(),
    );
    engine.start(emptyState());
    playMove(engine, moveAt(0));

    expect(engine.elapsedTime()).toBeUndefined();
  });
});
