/** @jest-environment node */
import { Score } from '../../../src/domain/shared/score';
import type { ReadonlyBoard } from '../../../src/domain/engine/board/board';
import { GameEngine } from '../../../src/domain/engine/turn/game-engine';
import { GameId } from '../../../src/domain/shared/game-id';
import { MoveHistory } from '../../../src/domain/engine/history/move-history';
import { FixedListPieceSource } from '../../../src/domain/engine/random/piece-source';
import { RedoableHistory } from '../../../src/domain/engine/history/redoable-history';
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
  type FakeSnapshot,
} from '../../support/engine/fake-game';
import { dataOf } from '../../support/engine/game-ended';
import { phaseShownBy } from '../../support/engine/phase-name';
import { square, squareTopology, type SquareCoord } from '../../support/engine/square-topology';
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

type FakeGame = GameEngine<FakeCell, SquareCoord, FakeMove, FakeState>;

// The filled cells of a board in plain facts: its key and the fake cell value.
function filled(board: ReadonlyBoard<FakeCell, SquareCoord>): [string, number][] {
  return board.occupiedCells().map(([at, cell]) => [delivered(squareTopology.key(at)), cell.value]);
}

function historyGame(rules = new FakeRules()) {
  const history = new MoveHistory();
  const engine = new GameEngine(
    MATCH_ID,
    GameId.of('fake-game'),
    rules,
    new OnePointScoring(),
    history,
  );
  engine.start(emptyState());
  return { engine };
}

// A started game whose history can redo, as `FitFactory` gives it (#178).
function redoGame() {
  const engine = new GameEngine(
    MATCH_ID,
    GameId.of('fake-game'),
    new FakeRules(),
    new OnePointScoring(),
    new RedoableHistory(),
  );
  engine.start(emptyState());
  return { engine };
}

// A started game of a variant with no undo: its factory gives no history.
function gameWithNoHistory() {
  const engine = new GameEngine(
    MATCH_ID,
    GameId.of('fake-game'),
    new FakeRules(),
    new OnePointScoring(),
  );
  engine.start(emptyState());
  return { engine };
}

// The plain facts of a game for a comparison of two runs.
function factsOf(engine: FakeGame) {
  const state = engine.snapshot();
  return {
    cells: filled(state.boardCopy()),
    score: state.scoreSoFar(),
    phase: phaseShownBy(engine, moveAt(9)),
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

// A game with one played move, whose scoring asked for an undo inside a second move.
function reentrantUndoGame() {
  const scoring = new UndoingScoring();
  const engine = new GameEngine(
    MATCH_ID,
    GameId.of('fake-game'),
    new FakeRules(),
    scoring,
    new MoveHistory(),
  );
  engine.start(emptyState());
  playMove(engine, moveAt(0));
  scoring.game = engine;
  playMove(engine, moveAt(1));
  return { engine, scoring };
}

describe('GameEngine undo through the root', () => {
  it('should_offer_no_undo_and_no_redo_when_the_engine_has_no_history', () => {
    const { engine } = gameWithNoHistory();

    playMove(engine, moveAt(0));

    expect([engine.offersUndo(), engine.canUndo(), engine.canRedo()]).toEqual([
      false,
      false,
      false,
    ]);
  });

  it.each([
    { ask: (game: FakeGame) => game.undo(), refusal: 'The game offers no undo.' },
    { ask: (game: FakeGame) => game.redo(), refusal: 'The game offers no redo.' },
  ])(
    'should_refuse_and_change_nothing_when_a_game_with_no_history_is_asked_to_undo_or_to_redo',
    ({ ask, refusal }) => {
      const { engine } = gameWithNoHistory();
      playMove(engine, moveAt(0));
      const played = factsOf(engine);

      expect(() => ask(engine)).toThrow(new RangeError(refusal));

      expect(factsOf(engine)).toEqual(played);
    },
  );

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
    const history = new MoveHistory();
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

  // The undo takes the state back in place, and an earlier photo does not change with it.
  it('should_keep_an_earlier_photo_when_the_game_takes_its_move_back', () => {
    const { engine } = historyGame();
    playMove(engine, moveAt(0));
    const photo = engine.snapshot();

    engine.undo();

    expect(filled(photo.boardCopy())).toEqual([['0,0', 1]]);
    expect(photo.scoreSoFar()).toEqual(Score.of(1));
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

  it('should_forget_the_moves_and_refuse_the_undo_when_the_last_move_ends_the_game', () => {
    const { engine } = historyGame();
    [moveAt(0), moveAt(1), moveAt(0, 1), moveAt(1, 1)].forEach((move) => playMove(engine, move));
    const finished = factsOf(engine);

    expect(finished.phase).toBe('game-over');
    expect(engine.canUndo()).toBe(false);
    expect(() => engine.undo()).toThrow(new RangeError('The history has no move to undo.'));
    expect(factsOf(engine)).toEqual(finished);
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
  });

  it('should_take_the_move_back_when_the_game_resumes_after_a_refused_undo', () => {
    const { engine } = historyGame();
    playMove(engine, moveAt(0));
    engine.pause();
    expect(() => engine.undo()).toThrow(RangeError);
    engine.resume();

    engine.undo();

    expect(factsOf(engine)).toEqual({ cells: [], score: Score.of(0), phase: 'playing' });
  });

  // `tryPlay()` enters the resolving phase before it calls the scoring.
  // The resolving phase refuses an undo, so the turn of the reentrant call stays whole.
  it('should_refuse_the_undo_and_save_the_turn_when_the_scoring_asks_for_an_undo_inside_a_turn', () => {
    const { engine, scoring } = reentrantUndoGame();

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
  });

  // The refused undo keeps its command, so both moves still come back.
  it('should_take_back_both_moves_when_an_undo_inside_the_second_turn_was_refused', () => {
    const { engine } = reentrantUndoGame();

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
  });

  it('should_take_the_redone_move_back_when_it_is_undone_again', () => {
    const { engine } = redoGame();
    playMove(engine, moveAt(0));
    playMove(engine, moveAt(1));
    engine.undo();
    engine.redo();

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
  });

  it('should_give_the_move_back_when_the_game_resumes_after_a_refused_redo', () => {
    const { engine } = redoGame();
    playMove(engine, moveAt(0));
    engine.undo();
    engine.pause();
    expect(() => engine.redo()).toThrow(RangeError);
    engine.resume();

    engine.redo();

    expect(factsOf(engine)).toEqual({ cells: [['0,0', 1]], score: Score.of(1), phase: 'playing' });
  });

  it('should_play_the_same_turns_when_the_engine_has_a_history', () => {
    const run = (withHistory: boolean) => {
      const history = withHistory ? new MoveHistory() : undefined;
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
