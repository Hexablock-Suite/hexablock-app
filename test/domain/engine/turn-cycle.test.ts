/** @jest-environment node */
import { Score } from '../../../src/domain/shared/score';
import { GameEngine } from '../../../src/domain/engine/turn/game-engine';
import { GameId } from '../../../src/domain/shared/game-id';
import { MatchId } from '../../../src/domain/engine/match-id';
import { Outcome } from '../../../src/domain/engine/events/outcome';
import { RedoableHistory } from '../../../src/domain/engine/history/redoable-history';
import { FixedListPieceSource } from '../../../src/domain/engine/random/piece-source';
import { Resolution } from '../../../src/domain/engine/turn/resolution';
import { fakeCell, type FakeCell } from '../../support/engine/fake-cell';
import {
  emptyState,
  FakeRules,
  FakeState,
  OnePointScoring,
  SourceRules,
  sourceState,
  type FakeMove,
  FakeSnapshot,
  type SourceState,
} from '../../support/engine/fake-game';
import { dataOf, gameEndedOf } from '../../support/engine/game-ended';
import { phaseShownBy } from '../../support/engine/phase-name';
import { square, type SquareCoord } from '../../support/engine/square-topology';
import { MATCH_ID } from '../../support/engine/match-id';
import { playMove } from '../../support/engine/play-move';

// The turn cycle (statement §3.1): start, receive, validate, apply, resolve, evaluate, notify.
// The engine records the event of the notify step and tells nobody. `ApplyMove` takes
// the event and delivers it (issue #233).
// The cell type, the rules and the scoring exist only in test/ (APP-NFR-13).

type FakeGame = GameEngine<FakeCell, SquareCoord, FakeMove, FakeState>;

function newGame() {
  const engine = new GameEngine(
    MATCH_ID,
    GameId.of('fake-game'),
    new FakeRules(),
    new OnePointScoring(),
  );
  return { engine };
}

// Rules whose `resolve()` refuses the move after `apply()` has put the cell on the copy.
class RejectingResolveRules extends FakeRules {
  override resolve(): Resolution {
    return Resolution.rejected();
  }
}

// The steps of a turn after the validation. The scoring is a step of the engine.
type TurnStep = 'apply' | 'resolve' | 'evaluate' | 'score';

// The failure of one step of a turn. The step throws while `armed` is true.
class StepFailure {
  armed = false;

  constructor(private readonly step: TurnStep) {}

  throwAt(step: TurnStep): void {
    if (this.armed && this.step === step) throw new Error(`${step} failed`);
  }
}

// Rules that throw in the step of `failure`.
// `apply()` throws after it has put the cell on the copy.
class ThrowingStepRules extends FakeRules {
  constructor(private readonly failure: StepFailure) {
    super();
  }

  override apply(state: FakeState, move: FakeMove): FakeState {
    const next = super.apply(state, move);
    this.failure.throwAt('apply');
    return next;
  }

  override resolve(state: FakeState): Resolution {
    this.failure.throwAt('resolve');
    return super.resolve(state);
  }

  override evaluate(state: FakeState): Outcome {
    this.failure.throwAt('evaluate');
    return super.evaluate(state);
  }
}

// A scoring policy that throws when `failure` is a failure of the scoring.
class ThrowingStepScoring extends OnePointScoring {
  constructor(private readonly failure: StepFailure) {
    super();
  }

  override score(before: FakeSnapshot, after: FakeSnapshot): Score {
    this.failure.throwAt('score');
    return super.score(before, after);
  }
}

// A scoring policy that calls `engine.tryPlay()` again from `score()`, a reentrant call.
// It keeps the error of the inner call and scores the outer turn.
class ReentrantScoring extends OnePointScoring {
  engine: FakeGame | undefined;
  innerError: unknown;

  override score(before: FakeSnapshot, after: FakeSnapshot): Score {
    try {
      this.engine?.tryPlay(place(1, 0));
    } catch (error) {
      this.innerError = error;
    }
    return super.score(before, after);
  }
}

function place(col: number, row: number, value = 1): FakeMove {
  return { at: square(col, row), cell: fakeCell(value) };
}

// The rules reject this move. A phase that refuses every move names itself when it gets it.
const outsideTheBoard = place(9, 9);

describe('a turn of the game', () => {
  it('should_put_the_cell_on_the_board_and_add_points_when_the_move_is_valid', () => {
    const { engine } = newGame();
    engine.start(emptyState());

    const outcome = playMove(engine, place(1, 0, 7));

    expect(outcome).toBe(Outcome.playing);
    expect(engine.snapshot().boardCopy().occupantAt(square(1, 0))).toEqual(fakeCell(7));
    expect(engine.snapshot().scoreSoFar()).toEqual(Score.of(1));
  });

  it('should_keep_the_board_and_the_score_when_the_move_is_invalid', () => {
    const { engine } = newGame();
    engine.start(emptyState());
    playMove(engine, place(0, 0));

    const outcome = playMove(engine, place(0, 0, 9));

    expect(outcome).toBe(Outcome.playing);
    expect(engine.snapshot().boardCopy().occupantAt(square(0, 0))).toEqual(fakeCell(1));
    expect(engine.snapshot().scoreSoFar()).toEqual(Score.of(1));
    expect(phaseShownBy(engine, outsideTheBoard)).toBe('playing');
  });

  it('should_keep_the_old_board_when_resolve_rejects_the_move_after_apply', () => {
    const engine = new GameEngine(
      MATCH_ID,
      GameId.of('fake-game'),
      new RejectingResolveRules(),
      new OnePointScoring(),
    );
    engine.start(emptyState());

    const outcome = playMove(engine, place(0, 0));

    expect(outcome).toBe(Outcome.playing);
    expect(engine.snapshot().boardCopy().occupantAt(square(0, 0))).toBeUndefined();
    expect(engine.snapshot().scoreSoFar()).toEqual(Score.of(0));
    expect(phaseShownBy(engine, outsideTheBoard)).toBe('playing');
    expect(engine.takeEvents()).toEqual([]);
  });

  it('should_record_game_ended_with_the_final_score_when_the_board_fills', () => {
    const { engine } = newGame();
    engine.start(emptyState());

    [place(0, 0), place(1, 0), place(0, 1)].forEach((move) => playMove(engine, move));
    const outcome = playMove(engine, place(1, 1));

    expect(outcome).toBe(Outcome.gameOver);
    expect(phaseShownBy(engine, outsideTheBoard)).toBe('game-over');
    const events = engine.takeEvents();
    expect(events).toHaveLength(1);
    expect(dataOf(events[0])).toEqual({
      gameId: GameId.of('fake-game'),
      matchId: MATCH_ID,
      outcome: Outcome.gameOver,
      finalScore: Score.of(4),
    });
  });

  it('should_record_nothing_when_the_game_goes_on', () => {
    const { engine } = newGame();
    engine.start(emptyState());

    playMove(engine, place(0, 0));

    expect(engine.takeEvents()).toEqual([]);
  });

  // The root keeps each event until a caller takes it. A taken event leaves the list.
  it('should_give_each_recorded_event_once_when_the_events_are_taken_twice', () => {
    const { engine } = newGame();
    engine.start(emptyState(1));
    playMove(engine, place(0, 0));

    const first = engine.takeEvents();
    const second = engine.takeEvents();

    expect([first.length, second.length]).toEqual([1, 0]);
  });

  it('should_throw_when_play_runs_before_start', () => {
    const { engine } = newGame();

    expect(() => playMove(engine, place(0, 0))).toThrow('not started');
  });

  it('should_throw_and_keep_the_board_when_the_game_is_paused', () => {
    const { engine } = newGame();
    engine.start(emptyState());
    engine.pause();

    expect(() => playMove(engine, place(0, 0))).toThrow(
      new RangeError('The game cannot accept a move in the paused phase.'),
    );
    expect(engine.snapshot().boardCopy().occupiedCells()).toEqual([]);
  });

  it('should_accept_moves_again_when_a_paused_game_resumes', () => {
    const { engine } = newGame();
    engine.start(emptyState());
    engine.pause();
    engine.resume();

    expect(playMove(engine, place(0, 0))).toBe(Outcome.playing);
  });

  it('should_throw_when_a_move_comes_after_game_over', () => {
    const { engine } = newGame();
    engine.start(emptyState(1));
    playMove(engine, place(0, 0));

    expect(() => playMove(engine, place(0, 0))).toThrow(
      new RangeError('The game cannot accept a move in the game-over phase.'),
    );
  });

  it('should_keep_the_engine_unchanged_when_the_initial_state_is_changed_after_start', () => {
    const { engine } = newGame();
    const initial = emptyState();
    engine.start(initial);

    initial.board.occupy(square(0, 0), fakeCell(5));

    expect(engine.snapshot().boardCopy().occupantAt(square(0, 0))).toBeUndefined();
  });
});

// A game with one played move, whose `step` throws on the next move.
function armedGame(step: TurnStep) {
  const failure = new StepFailure(step);
  const engine = new GameEngine(
    MATCH_ID,
    GameId.of('fake-game'),
    new ThrowingStepRules(failure),
    new ThrowingStepScoring(failure),
  );
  engine.start(emptyState());
  playMove(engine, place(0, 0));
  failure.armed = true;
  return { engine, failure };
}

// The board cells, the score and the phase name of a game.
function summary(engine: FakeGame) {
  const state = engine.snapshot();
  return {
    cells: state.boardCopy().occupiedCells(),
    score: state.scoreSoFar(),
    phase: phaseShownBy(engine, outsideTheBoard),
  };
}

const afterOneMove = { cells: [[square(0, 0), fakeCell(1)]], score: Score.of(1), phase: 'playing' };

describe('GameEngine edge cases', () => {
  const steps: TurnStep[] = ['apply', 'resolve', 'evaluate', 'score'];

  it.each(steps)(
    'should_keep_the_board_the_score_and_the_phase_and_record_nothing_when_a_step_of_the_turn_throws',
    (step) => {
      const { engine } = armedGame(step);

      expect(() => playMove(engine, place(1, 0))).toThrow(`${step} failed`);

      expect(summary(engine)).toEqual(afterOneMove);
      expect(engine.takeEvents()).toEqual([]);
    },
  );

  it.each(steps)('should_play_the_move_when_a_turn_that_threw_is_played_again', (step) => {
    const { engine, failure } = armedGame(step);
    expect(() => playMove(engine, place(1, 0))).toThrow(`${step} failed`);
    failure.armed = false;

    const outcome = playMove(engine, place(1, 0));

    expect(outcome).toBe(Outcome.playing);
    expect(summary(engine)).toEqual({
      cells: [
        [square(0, 0), fakeCell(1)],
        [square(1, 0), fakeCell(1)],
      ],
      score: Score.of(2),
      phase: 'playing',
    });
  });

  // `tryPlay()` enters the resolving phase before it calls the rules and the scoring.
  // The resolving phase refuses a move, so a reentrant `tryPlay()` throws a RangeError.
  it('should_reject_a_reentrant_play_when_the_scoring_calls_play_during_a_turn', () => {
    const scoring = new ReentrantScoring();
    const engine = new GameEngine(MATCH_ID, GameId.of('fake-game'), new FakeRules(), scoring);
    scoring.engine = engine;
    engine.start(emptyState());

    const outcome = playMove(engine, place(0, 0));

    expect(scoring.innerError).toBeInstanceOf(RangeError);
    expect(scoring.innerError).toEqual(
      new RangeError('The game cannot accept a move in the resolving phase.'),
    );
    expect(outcome).toBe(Outcome.playing);
    expect(summary(engine)).toEqual(afterOneMove);
  });

  it('should_start_a_new_game_when_start_runs_after_game_over', () => {
    const { engine } = newGame();
    engine.start(emptyState(1));
    playMove(engine, place(0, 0));

    engine.start(emptyState(1));

    expect(phaseShownBy(engine, outsideTheBoard)).toBe('playing');
    expect(engine.snapshot().boardCopy().occupiedCells()).toEqual([]);
    expect(engine.snapshot().scoreSoFar()).toEqual(Score.of(0));
  });

  it('should_keep_the_event_of_the_old_game_when_the_game_starts_again_before_a_caller_takes_it', () => {
    const { engine } = newGame();
    engine.start(emptyState(1));
    playMove(engine, place(0, 0));

    engine.start(emptyState(1));

    expect(engine.takeEvents()).toHaveLength(1);
  });

  it('should_end_and_record_its_own_event_when_the_board_of_a_restarted_game_fills', () => {
    const { engine } = newGame();
    engine.start(emptyState(1));
    playMove(engine, place(0, 0));
    engine.takeEvents();
    engine.start(emptyState(1));

    const outcome = playMove(engine, place(0, 0));

    expect(outcome).toBe(Outcome.gameOver);
    expect(engine.takeEvents()).toHaveLength(1);
  });
});

// Rules whose `evaluate()` returns `outcome` for every move.
class FixedOutcomeRules extends FakeRules {
  constructor(private readonly outcome: Outcome) {
    super();
  }

  override evaluate(): Outcome {
    return this.outcome;
  }
}

// A scoring policy that builds the score of every move from `points`.
// `Score.of()` refuses a value that is not a valid score, so the policy throws inside the turn.
class FixedScoring extends OnePointScoring {
  constructor(private readonly points: number) {
    super();
  }

  override score(): Score {
    return Score.of(this.points);
  }
}

// A state whose photo throws once the state has points. On a board of one cell, only the
// photo that the engine takes for the event at the end of the turn has points.
class PointsPhotoThrowingState extends FakeState {
  override clone(): PointsPhotoThrowingState {
    return new PointsPhotoThrowingState(this.board.clone(), this.score);
  }

  override snapshot(): FakeSnapshot {
    if (this.score.isHigherThan(Score.of(0))) throw new Error('photo failed');
    return super.snapshot();
  }
}

// Rules that draw from the piece source of the state (classes.md decision 31).
// The first `apply()` throws after the draw.
class DrawingRules extends SourceRules {
  private failed = false;

  override apply(state: SourceState, at: SquareCoord): SourceState {
    const next = super.apply(state, at);
    if (!this.failed) {
      this.failed = true;
      throw new Error('apply failed');
    }
    return next;
  }
}

// Rules whose `resolve()` rejects every move after `apply()` has drawn a piece.
class RejectingDrawRules extends SourceRules {
  rejecting = true;

  override resolve(state: SourceState): Resolution {
    return this.rejecting ? Resolution.rejected() : super.resolve(state);
  }
}

// A game whose state holds a fixed list of three pieces.
function sourceGame(rules: SourceRules) {
  const engine = new GameEngine(MATCH_ID, GameId.of('fake-game'), rules, {
    score: () => Score.of(1),
  });
  engine.start(sourceState(new FixedListPieceSource([fakeCell(1), fakeCell(2), fakeCell(3)])));
  return engine;
}

function gameWith(rules: FakeRules, scoring: OnePointScoring = new OnePointScoring()) {
  const engine = new GameEngine(MATCH_ID, GameId.of('fake-game'), rules, scoring);
  engine.start(emptyState());
  return { engine };
}

const initial = { cells: [], score: Score.of(0), phase: 'playing' };

describe('GameEngine review findings', () => {
  it.each([Number.NaN, Number.POSITIVE_INFINITY, -1, 0.5])(
    'should_throw_and_keep_the_state_when_the_scoring_gives_a_score_that_is_not_valid',
    (points) => {
      const { engine } = gameWith(new FakeRules(), new FixedScoring(points));

      expect(() => playMove(engine, place(0, 0))).toThrow(
        new RangeError(`A score needs a whole number of 0 or more, not ${points}.`),
      );

      expect(summary(engine)).toEqual(initial);
      expect(engine.takeEvents()).toEqual([]);
    },
  );

  it('should_add_the_points_when_the_scoring_gives_a_valid_score', () => {
    const { engine } = gameWith(new FakeRules(), new FixedScoring(7));

    playMove(engine, place(0, 0));
    playMove(engine, place(0, 1));

    expect(engine.snapshot().scoreSoFar()).toEqual(Score.of(14));
  });

  it('should_answer_the_outcome_and_the_points_of_the_turn_when_a_move_ends_the_game', () => {
    const { engine } = gameWith(new FixedOutcomeRules(Outcome.gameOver));

    const turn = engine.tryPlay(place(0, 0));

    // The resolution also carries the point of the placed cell, which the scoring added (#294).
    expect(turn.equals(Resolution.resolved().evaluated(Outcome.gameOver).scored(Score.of(1)))).toBe(
      true,
    );
  });

  // The engine builds the event inside the turn (issue #233). So a photo that throws there
  // leaves the turn unsaved, and the game records no event.
  it('should_keep_the_state_and_record_nothing_when_the_photo_of_the_event_throws', () => {
    const engine = new GameEngine(
      MATCH_ID,
      GameId.of('fake-game'),
      new FakeRules(),
      new OnePointScoring(),
    );
    engine.start(new PointsPhotoThrowingState(emptyState(1).board));

    expect(() => playMove(engine, place(0, 0))).toThrow('photo failed');

    expect(phaseShownBy(engine, outsideTheBoard)).toBe('playing');
    expect(engine.snapshot().boardCopy().occupiedCells()).toEqual([]);
    expect(engine.takeEvents()).toEqual([]);
  });

  it('should_return_a_rejected_resolution_and_record_nothing_when_the_rules_reject_the_move', () => {
    const { engine } = gameWith(new RejectingResolveRules());

    const turn = engine.tryPlay(place(0, 0));

    expect(turn.equals(Resolution.rejected())).toBe(true);
    expect(engine.takeEvents()).toEqual([]);
  });

  // The rollback covers the piece source in the state too, so the retry draws the same piece.
  it('should_draw_the_same_piece_when_a_turn_is_retried_after_a_throw', () => {
    const engine = sourceGame(new DrawingRules());

    expect(() => playMove(engine, square(0, 0))).toThrow('apply failed');

    playMove(engine, square(0, 0));

    expect(engine.snapshot().boardCopy().occupantAt(square(0, 0))).toEqual(fakeCell(1));
    expect([...engine.snapshot().source]).toEqual([fakeCell(2), fakeCell(3)]);
  });

  it('should_keep_the_source_position_when_the_rules_reject_a_move_after_apply', () => {
    const engine = sourceGame(new RejectingDrawRules());

    const turn = engine.tryPlay(square(0, 0));

    expect(turn.wasAccepted()).toBe(false);
    expect(engine.snapshot().boardCopy().occupiedCells()).toEqual([]);
    expect([...engine.snapshot().source]).toEqual([fakeCell(1), fakeCell(2), fakeCell(3)]);
  });

  it('should_draw_the_piece_of_the_rejected_move_when_the_next_move_is_accepted', () => {
    const rules = new RejectingDrawRules();
    const engine = sourceGame(rules);
    engine.tryPlay(square(0, 0));
    rules.rejecting = false;

    const turn = engine.tryPlay(square(0, 0));

    expect(turn.wasAccepted()).toBe(true);
    expect(engine.snapshot().boardCopy().occupantAt(square(0, 0))).toEqual(fakeCell(1));
  });

  it('should_record_game_ended_with_the_victory_outcome_when_the_rules_return_victory', () => {
    const { engine } = gameWith(new FixedOutcomeRules(Outcome.victory));

    const outcome = playMove(engine, place(0, 0));

    expect(outcome).toBe(Outcome.victory);
    expect(phaseShownBy(engine, outsideTheBoard)).toBe('victory');
    const events = engine.takeEvents();
    expect(events).toHaveLength(1);
    expect(gameEndedOf(events[0]).isVictory()).toBe(true);
    expect(dataOf(events[0])).toEqual({
      gameId: GameId.of('fake-game'),
      matchId: MATCH_ID,
      outcome: Outcome.victory,
      finalScore: Score.of(1),
    });
  });

  it('should_throw_when_pause_is_called_before_start', () => {
    const { engine } = newGame();

    expect(() => engine.pause()).toThrow(new RangeError('The game has not started.'));

    // The phase of a game shows only after a start, so the refused pause leaves no started game.
    expect(() => engine.snapshot()).toThrow(new RangeError('The game has not started.'));
    expect(engine.takeEvents()).toEqual([]);
  });
});

// No query gives the phase: the answers of the game to a move show it (#789).
describe('GameEngine phase', () => {
  it('should_take_a_move_when_the_game_has_started', () => {
    const { engine } = newGame();

    engine.start(emptyState());

    expect(phaseShownBy(engine, outsideTheBoard)).toBe('playing');
    expect(engine.accepts(place(0, 0))).toBe(true);
  });
});

// The identity of the aggregate root (classes.md decisions 26 and 30). `GameId` names the variant,
// so two matches of one variant have the same `GameId`, and only the `MatchId` tells them apart.
function matchOf(id: MatchId, size = 2) {
  const engine = new GameEngine(
    id,
    GameId.of('fake-game'),
    new FakeRules(),
    new OnePointScoring(),
    new RedoableHistory(),
  );
  engine.start(emptyState(size, id));
  return { engine };
}

describe('GameEngine identity', () => {
  it('should_be_the_same_game_when_two_engines_have_the_same_match_id_whatever_their_boards_hold', () => {
    const first = matchOf(MatchId.of('match-a')).engine;
    const second = matchOf(MatchId.of('match-a'), 3).engine;
    playMove(first, place(0, 0));

    expect(first.snapshot().boardCopy().occupiedCells()).not.toEqual(
      second.snapshot().boardCopy().occupiedCells(),
    );
    expect([first.equals(second), second.equals(first), first.equals(first)]).toEqual([
      true,
      true,
      true,
    ]);
  });

  it('should_be_another_game_when_two_engines_of_one_variant_have_different_match_ids', () => {
    const first = matchOf(MatchId.of('match-a')).engine;
    const second = matchOf(MatchId.of('match-b')).engine;

    expect(first.snapshot().boardCopy().occupiedCells()).toEqual(
      second.snapshot().boardCopy().occupiedCells(),
    );
    expect([first.equals(second), second.equals(first)]).toEqual([false, false]);
  });

  it.each([
    (game: FakeGame) => playMove(game, place(0, 0)),
    (game: FakeGame) => {
      playMove(game, place(0, 0));
      game.undo();
    },
    (game: FakeGame) => {
      playMove(game, place(0, 0));
      game.undo();
      game.redo();
    },
    (game: FakeGame) => game.pause(),
    (game: FakeGame) => game.start(emptyState(3, MatchId.of('match-a'))),
  ])(
    'should_keep_its_identity_when_the_game_plays_undoes_redoes_pauses_or_starts_again',
    (change) => {
      const { engine } = matchOf(MatchId.of('match-a'));
      const same = matchOf(MatchId.of('match-a')).engine;

      change(engine);

      expect(engine.equals(same)).toBe(true);
    },
  );

  // The state takes its identity from the game, so the game refuses a state of another match.
  it('should_throw_a_range_error_and_keep_the_game_when_the_first_state_belongs_to_another_match', () => {
    const { engine } = matchOf(MatchId.of('match-a'));
    playMove(engine, place(0, 0));
    const before = engine.snapshot();

    expect(() => engine.start(emptyState(2, MatchId.of('match-b')))).toThrow(
      new RangeError('The first state belongs to another match.'),
    );
    expect(engine.snapshot().boardCopy().occupiedCells()).toEqual(
      before.boardCopy().occupiedCells(),
    );
    expect(engine.snapshot().scoreSoFar()).toEqual(Score.of(1));
    expect(engine.snapshot().belongsTo(MatchId.of('match-a'))).toBe(true);
  });

  it('should_record_game_ended_with_the_variant_id_and_the_match_id_when_the_game_ends', () => {
    const { engine } = matchOf(MatchId.of('match-a'), 1);

    playMove(engine, place(0, 0));

    const events = engine.takeEvents();
    expect(events).toHaveLength(1);
    const { gameId, matchId } = dataOf(events[0]);
    expect(gameId.equals(GameId.of('fake-game'))).toBe(true);
    expect(matchId.equals(MatchId.of('match-a'))).toBe(true);
    expect(matchId.equals(MatchId.of('match-b'))).toBe(false);
  });
});
