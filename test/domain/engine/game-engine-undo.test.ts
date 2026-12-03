/** @jest-environment node */
import { Outcome } from '../../../src/domain/engine/events/outcome';
import { Score } from '../../../src/domain/shared/score';
import type { Board, ReadonlyBoard } from '../../../src/domain/engine/board/board';
import { GameEngine } from '../../../src/domain/engine/turn/game-engine';
import { GameId } from '../../../src/domain/shared/game-id';
import { MoveHistory } from '../../../src/domain/engine/history/move-history';
import { FixedListPieceSource } from '../../../src/domain/engine/random/piece-source';
import { RedoableHistory } from '../../../src/domain/engine/history/redoable-history';
import { Resolution } from '../../../src/domain/engine/turn/resolution';
import { GameFactory } from '../../../src/domain/engine/factory/game-factory';
import type { MoveCommand } from '../../../src/domain/engine/history/move-command';
import type { IRedoable, IUndoable } from '../../../src/domain/engine/history/undo-capabilities';
import { fakeCell, type FakeCell } from '../../support/engine/fake-cell';
import {
  emptyState,
  FakeRules,
  FakeState,
  OnePointScoring,
  SourceRules,
  sourceState,
  fakeGameFactory,
  type FakeMove,
  type FakeSnapshot,
  type SourceSnapshot,
} from '../../support/engine/fake-game';
import { dataOf } from '../../support/engine/game-ended';
import { phaseNameOf } from '../../support/engine/phase-name';
import {
  square,
  squareTopology,
  type SquareAxis,
  type SquareCoord,
} from '../../support/engine/square-topology';
import { MATCH_ID } from '../../support/engine/match-id';
import { delivered } from '../../support/engine/value-receiver';
import { playMove } from '../../support/engine/play-move';

// `GameEngine` takes the state back through its own undo (classes.md decisions 27 and 34).
// The root is the only door: a caller asks `undo()`, `redo()`, `canUndo()`, `canRedo()` and
// `offersUndo()`, and the root never hands out its history (issue #234).
// The engine is the Memento originator: it clones the state and restores it.

const moveAt = (col: number, row = 0): FakeMove => ({
  at: square(col, row),
  cell: fakeCell(col + 1),
});

// The filled cells of a board in plain facts: its key and the fake cell value.
function filled(board: ReadonlyBoard<FakeCell, SquareCoord>): [string, number][] {
  return board.occupiedCells().map(([at, cell]) => [delivered(squareTopology.key(at)), cell.value]);
}

function historyGame(rules = new FakeRules(), size = 2) {
  const history = new MoveHistory<FakeMove, FakeSnapshot>();
  const engine = new GameEngine(
    MATCH_ID,
    GameId.of('fake-game'),
    rules,
    new OnePointScoring(),
    history,
  );
  engine.start(emptyState(size));
  return { engine };
}

// A started game whose history can redo, as `FitFactory` gives it (#178).
function redoGame() {
  const engine = new GameEngine(
    MATCH_ID,
    GameId.of('fake-game'),
    new FakeRules(),
    new OnePointScoring(),
    new RedoableHistory<FakeMove, FakeSnapshot>(),
  );
  engine.start(emptyState());
  return { engine };
}

// The plain facts of a game for a comparison of two runs.
function factsOf(engine: GameEngine<FakeCell, SquareCoord, FakeMove, FakeState>) {
  const state = engine.snapshot();
  return {
    cells: filled(state.boardCopy()),
    score: state.scoreSoFar(),
    phase: phaseNameOf(engine.currentPhase()),
  };
}

// Rules that throw in `resolve()` while `armed` is true, after `apply()` has run on the copy.
class ArmedRules extends FakeRules {
  armed = false;

  override resolve(state: FakeState): Resolution {
    if (this.armed) throw new Error('resolve failed');
    return super.resolve(state);
  }
}

// A state that shares a budget of clones with its copies, so a test picks the failing clone.
// A state that takes photos only while its budget lasts. Each copy shares the budget.
class PhotoOnBudgetState extends FakeState {
  constructor(
    board: FakeState['board'],
    private readonly budget: { left: number },
    score: Score = Score.of(0),
  ) {
    super(board, score);
  }

  override clone(): PhotoOnBudgetState {
    return new PhotoOnBudgetState(this.board.clone(), this.budget, this.score);
  }

  override snapshot(): FakeSnapshot {
    if (this.budget.left === 0) throw new Error('photo failed');
    this.budget.left -= 1;
    return super.snapshot();
  }
}

// A scoring policy that asks the root for an undo from `score()`, a reentrant call.
// It keeps the error of the undo and scores the turn.
class UndoingScoring extends OnePointScoring {
  game: { undo(): void } | undefined;
  innerError: unknown;

  override score(before: FakeSnapshot, after: FakeSnapshot): Score {
    try {
      this.game?.undo();
    } catch (error) {
      this.innerError = error;
    }
    return super.score(before, after);
  }
}

// A history that can redo, as the factory of a redo variant gives it (#178).
// It counts each redo, so a test sees that the root asks the history.
class CountingRedoHistory extends MoveHistory<FakeMove, FakeSnapshot> implements IRedoable {
  redone = 0;

  override redoable(): IRedoable {
    return this;
  }

  canRedo(): boolean {
    return true;
  }

  redo(): void {
    this.redone += 1;
  }
}

// A history that the test writes by hand. It is no `MoveHistory`: it only implements
// `IUndoable`, the capability that the root depends on (issue #414, classes.md decision 27).
// It writes the name of each call, so a test sees what the root asks.
class HandHistory implements IUndoable<FakeMove, FakeSnapshot> {
  readonly calls: string[] = [];
  private readonly done: MoveCommand<FakeMove, FakeSnapshot>[] = [];

  record(command: MoveCommand<FakeMove, FakeSnapshot>): void {
    this.calls.push('record');
    this.done.push(command);
  }

  clear(): void {
    this.calls.push('clear');
    this.done.length = 0;
  }

  canUndo(): boolean {
    return this.done.length > 0;
  }

  undo(): void {
    this.calls.push('undo');
    this.done.at(-1)?.undo();
    this.done.pop();
  }

  redoable(): IRedoable | undefined {
    return undefined;
  }
}

describe('GameEngine undo through IUndoable', () => {
  it('should_undo_through_a_hand_written_history_when_the_history_implements_iundoable', () => {
    const history = new HandHistory();
    const engine = new GameEngine(
      MATCH_ID,
      GameId.of('fake-game'),
      new FakeRules(),
      new OnePointScoring(),
      history,
    );
    engine.start(emptyState());
    playMove(engine, moveAt(0));
    const couldUndo = engine.canUndo();

    engine.undo();

    expect(couldUndo).toBe(true);
    expect(filled(engine.snapshot().boardCopy())).toEqual([]);
    expect(engine.snapshot().scoreSoFar()).toEqual(Score.of(0));
    expect([engine.canUndo(), engine.canRedo()]).toEqual([false, false]);
    expect(history.calls).toEqual(['clear', 'record', 'undo']);
  });

  it('should_give_the_game_the_history_of_the_factory_when_the_factory_creates_an_iundoable', () => {
    const history = new HandHistory();
    const factory = { ...fakeGameFactory(), createHistory: () => history };
    const engine = new GameFactory(GameId.of('fake-game'), factory, {
      next: () => MATCH_ID,
    }).createGame();

    playMove(engine, moveAt(0));

    expect(engine.offersUndo()).toBe(true);
    expect(history.calls).toEqual(['clear', 'record']);
  });
});

describe('GameEngine undo through the root', () => {
  it('should_offer_no_undo_and_refuse_undo_and_redo_when_the_engine_has_no_history', () => {
    const engine = new GameEngine(
      MATCH_ID,
      GameId.of('fake-game'),
      new FakeRules(),
      new OnePointScoring(),
    );
    engine.start(emptyState());
    playMove(engine, moveAt(0));
    const played = factsOf(engine);

    expect([engine.offersUndo(), engine.canUndo(), engine.canRedo()]).toEqual([
      false,
      false,
      false,
    ]);
    expect(() => engine.undo()).toThrow(new RangeError('The game offers no undo.'));
    expect(() => engine.redo()).toThrow(new RangeError('The game offers no redo.'));
    expect(factsOf(engine)).toEqual(played);
  });

  it('should_offer_undo_with_no_move_to_undo_and_no_redo_when_the_game_starts', () => {
    const { engine } = historyGame();

    expect([engine.offersUndo(), engine.canUndo(), engine.canRedo()]).toEqual([true, false, false]);
  });

  it('should_refuse_the_redo_and_change_nothing_when_the_history_cannot_redo', () => {
    const { engine } = historyGame();
    playMove(engine, moveAt(0));
    const played = factsOf(engine);

    expect(engine.canRedo()).toBe(false);
    expect(() => engine.redo()).toThrow(new RangeError('The game offers no redo.'));
    expect(factsOf(engine)).toEqual(played);
  });

  it('should_ask_the_history_to_redo_when_the_history_can_redo', () => {
    const history = new CountingRedoHistory();
    const engine = new GameEngine(
      MATCH_ID,
      GameId.of('fake-game'),
      new FakeRules(),
      new OnePointScoring(),
      history,
    );
    engine.start(emptyState());

    expect(engine.canRedo()).toBe(true);
    engine.redo();

    expect(history.redone).toBe(1);
  });

  // A `@ts-expect-error` line is a compile-time test: `pnpm typecheck` fails
  // when the line compiles, because then the directive is unused.
  it('should_reject_at_compile_time_when_a_caller_asks_the_root_for_its_history_or_its_timer', () => {
    const { engine } = historyGame();
    const asks = [
      // @ts-expect-error The root hands out no history (issue #234).
      () => engine.undoable(),
      // @ts-expect-error The root hands out no redo capability (issue #234).
      () => engine.redoable(),
      // @ts-expect-error The root hands out no timer (issue #234).
      () => engine.timed(),
      // @ts-expect-error The rules hand out no timer (issue #234).
      () => new FakeRules().timed(),
    ];

    expect(asks).toHaveLength(4);
  });

  it('should_give_back_the_board_and_the_score_before_the_move_when_the_capability_undoes_it', () => {
    const { engine } = historyGame();
    playMove(engine, moveAt(0));
    const afterFirst = factsOf(engine);
    playMove(engine, moveAt(1));

    expect(engine.canUndo()).toBe(true);
    engine.undo();

    expect(factsOf(engine)).toEqual(afterFirst);
    expect(afterFirst).toEqual({ cells: [['0,0', 1]], score: Score.of(1), phase: 'playing' });
    expect(engine.canUndo()).toBe(true);
  });

  it('should_put_the_piece_source_back_when_the_undone_move_drew_a_piece', () => {
    const pieces = [fakeCell(1), fakeCell(2), fakeCell(3)];
    const history = new MoveHistory<SquareCoord, SourceSnapshot>();
    const engine = new GameEngine(
      MATCH_ID,
      GameId.of('fake-game'),
      new SourceRules(),
      { score: () => Score.of(0) },
      history,
    );
    engine.start(sourceState(new FixedListPieceSource(pieces)));
    playMove(engine, square(0, 0));

    engine.undo();
    playMove(engine, square(1, 0));

    // The draw of the undone move comes back, so the new move gets the same piece.
    expect(filled(engine.snapshot().boardCopy())).toEqual([['1,0', 1]]);
    expect(engine.snapshot().source.nextPiece()).toEqual(fakeCell(2));
  });

  it('should_keep_the_old_state_when_a_caller_changes_a_snapshot_after_a_move', () => {
    const { engine } = historyGame();
    playMove(engine, moveAt(0));

    // The photo shows a read-only board. A cast reaches its copy of the board.
    const photo = engine.snapshot();
    (photo.boardCopy() as Board<FakeCell, SquareCoord, SquareAxis>).occupy(
      square(1, 1),
      fakeCell(9),
    );
    engine.undo();

    expect(factsOf(engine)).toEqual({ cells: [], score: Score.of(0), phase: 'playing' });
  });

  it('should_record_nothing_when_the_rules_reject_the_move', () => {
    const { engine } = historyGame();

    engine.tryPlay({ at: square(9, 9), cell: fakeCell(1) });

    expect(engine.canUndo()).toBe(false);
  });

  it('should_record_nothing_when_the_turn_throws', () => {
    const rules = new ArmedRules();
    const { engine } = historyGame(rules);
    rules.armed = true;

    expect(() => playMove(engine, moveAt(0))).toThrow('resolve failed');

    expect(engine.canUndo()).toBe(false);
    expect(factsOf(engine)).toEqual({ cells: [], score: Score.of(0), phase: 'playing' });
  });

  it('should_save_no_turn_when_the_photo_for_the_undo_throws', () => {
    const budget = { left: Number.POSITIVE_INFINITY };
    const { engine } = historyGame();
    engine.start(new PhotoOnBudgetState(emptyState().board, budget));
    // After the rules, the first photo is the Memento: the photo of the state before the move.
    budget.left = 0;

    expect(() => playMove(engine, moveAt(0))).toThrow('photo failed');

    budget.left = Number.POSITIVE_INFINITY;
    expect(engine.canUndo()).toBe(false);
    expect(factsOf(engine)).toEqual({ cells: [], score: Score.of(0), phase: 'playing' });
    expect(playMove(engine, moveAt(0))).toBe(Outcome.playing);
    expect(engine.canUndo()).toBe(true);
  });

  it('should_forget_the_moves_and_keep_the_end_of_the_game_when_the_last_move_ends_it', () => {
    const { engine } = historyGame(new FakeRules(), 1);
    playMove(engine, moveAt(0));
    const finished = factsOf(engine);

    expect(finished.phase).toBe('game-over');
    expect(engine.canUndo()).toBe(false);
    expect(() => engine.undo()).toThrow(new RangeError('The history has no move to undo.'));
    expect(factsOf(engine)).toEqual(finished);
    expect(engine.takeEvents().map(dataOf)).toEqual([
      {
        gameId: GameId.of('fake-game'),
        matchId: MATCH_ID,
        outcome: Outcome.gameOver,
        finalScore: Score.of(1),
      },
    ]);
  });

  it('should_refuse_the_undo_and_change_nothing_when_the_game_is_paused', () => {
    const { engine } = historyGame();
    playMove(engine, moveAt(0));
    const played = factsOf(engine);
    engine.pause();

    expect(() => engine.undo()).toThrow(
      new RangeError('The game cannot accept an undo in the paused phase.'),
    );

    expect(engine.canUndo()).toBe(true);
    expect(factsOf(engine)).toEqual({ ...played, phase: 'paused' });

    engine.resume();
    engine.undo();

    expect(factsOf(engine)).toEqual({ cells: [], score: Score.of(0), phase: 'playing' });
  });

  // `tryPlay()` enters the resolving phase before it calls the scoring.
  // The resolving phase refuses an undo, so the turn of the reentrant call stays whole.
  it('should_refuse_a_reentrant_undo_and_keep_both_moves_when_the_scoring_asks_for_it_in_a_turn', () => {
    const scoring = new UndoingScoring();
    const engine = new GameEngine(
      MATCH_ID,
      GameId.of('fake-game'),
      new FakeRules(),
      scoring,
      new MoveHistory<FakeMove, FakeSnapshot>(),
    );
    engine.start(emptyState());
    playMove(engine, moveAt(0));
    scoring.game = engine;

    playMove(engine, moveAt(1));

    expect(scoring.innerError).toBeInstanceOf(RangeError);
    expect(scoring.innerError).toEqual(
      new RangeError('The game cannot accept an undo in the resolving phase.'),
    );
    expect(factsOf(engine)).toEqual({
      cells: [
        ['0,0', 1],
        ['1,0', 2],
      ],
      score: Score.of(2),
      phase: 'playing',
    });
    // The refused undo kept its command: both moves still come back.
    scoring.game = undefined;
    engine.undo();
    engine.undo();
    expect(factsOf(engine)).toEqual({ cells: [], score: Score.of(0), phase: 'playing' });
  });

  it('should_forget_the_moves_of_the_old_game_when_the_engine_starts_again', () => {
    const { engine } = historyGame();
    playMove(engine, moveAt(0));

    engine.start(emptyState());

    expect(engine.canUndo()).toBe(false);
    expect(factsOf(engine)).toEqual({ cells: [], score: Score.of(0), phase: 'playing' });
  });

  // Issue #178: `RedoableHistory` keeps each undone command, and the root redoes it.
  // The command gives back the photo after its move, so the redo gives back the same game.
  it('should_give_back_the_board_and_the_score_after_the_move_when_a_move_is_undone_and_redone', () => {
    const { engine } = redoGame();
    playMove(engine, moveAt(0));
    playMove(engine, moveAt(1));
    const played = factsOf(engine);
    engine.undo();
    engine.undo();

    expect(engine.canRedo()).toBe(true);
    engine.redo();
    engine.redo();

    expect(factsOf(engine)).toEqual(played);
    expect([engine.canUndo(), engine.canRedo()]).toEqual([true, false]);
    engine.undo();
    expect(factsOf(engine)).toEqual({ cells: [['0,0', 1]], score: Score.of(1), phase: 'playing' });
  });

  it('should_forget_the_undone_moves_when_a_new_move_is_played_after_an_undo', () => {
    const { engine } = redoGame();
    playMove(engine, moveAt(0));
    engine.undo();

    playMove(engine, moveAt(1));

    expect(engine.canRedo()).toBe(false);
    expect(() => engine.redo()).toThrow(new RangeError('The history has no move to redo.'));
    expect(factsOf(engine)).toEqual({ cells: [['1,0', 2]], score: Score.of(1), phase: 'playing' });
  });

  it('should_refuse_the_redo_and_change_nothing_when_the_game_is_paused', () => {
    const { engine } = redoGame();
    playMove(engine, moveAt(0));
    engine.undo();
    engine.pause();

    expect(() => engine.redo()).toThrow(
      new RangeError('The game cannot accept an undo in the paused phase.'),
    );

    expect(engine.canRedo()).toBe(true);
    expect(factsOf(engine)).toEqual({ cells: [], score: Score.of(0), phase: 'paused' });
    engine.resume();
    engine.redo();
    expect(factsOf(engine)).toEqual({ cells: [['0,0', 1]], score: Score.of(1), phase: 'playing' });
  });

  it('should_play_the_same_turns_when_the_engine_has_a_history', () => {
    const run = (withHistory: boolean) => {
      const history = withHistory ? new MoveHistory<FakeMove, FakeSnapshot>() : undefined;
      const engine = new GameEngine(
        MATCH_ID,
        GameId.of('fake-game'),
        new FakeRules(),
        new OnePointScoring(),
        history,
      );
      engine.start(emptyState());
      const reports = [moveAt(0), moveAt(0), moveAt(1), { at: square(9, 9), cell: fakeCell(1) }];
      return {
        answers: reports.map((move) => engine.tryPlay(move)),
        facts: factsOf(engine),
        events: engine.takeEvents().map(dataOf),
      };
    };

    expect(run(true)).toEqual(run(false));
  });
});
