import { Outcome } from '../../../../src/domain/engine/events/outcome';
import { ElapsedTime } from '../../../../src/domain/shared/elapsed-time';
import { Score } from '../../../../src/domain/shared/score';
import { GameId } from '../../../../src/domain/shared/game-id';
import { Moves } from '../../../../src/domain/shared/moves';
import { RedoableHistory } from '../../../../src/domain/engine/history/redoable-history';
import { Turns } from '../../../../src/domain/engine/geometry/turns';
import { PlaceFitPiece } from '../../../../src/domain/variants/hexa-fit/fit-move';
import { ManualClock } from '../../../support/engine/manual-clock';
import { square, squareTopology } from '../../../support/engine/square-topology';
import { startVariant } from '../../../support/engine/variant-game';
import {
  A,
  B,
  fitFactory,
  threeDominoFitFactory,
} from '../../../support/variants/hexa-fit/fit-game';
import { fitViewData } from '../../../support/variants/view-data';
import { PieceFitted } from '../../../../src/domain/variants/hexa-fit/piece-fitted';
import { dataOf } from '../../../support/engine/game-ended';
import { MATCH_ID } from '../../../support/engine/match-id';
import { BOARD_ID, STATE_ID } from '../../../support/engine/entity-ids';
import { delivered } from '../../../support/engine/value-receiver';
import { playMove } from '../../../support/engine/play-move';

// The Fit factory creates the whole family of Hexa Fit (issue 99, classes.md decision 31).

describe('a new Hexa Fit game', () => {
  it('should_start_the_level_and_win_it_with_one_move_when_the_fit_factory_builds_it', () => {
    const factory = fitFactory();

    const initial = factory.createInitialState(MATCH_ID, STATE_ID, BOARD_ID);
    const { engine } = startVariant(factory);
    const outcome = playMove(engine, new PlaceFitPiece(A, Turns.of(0), square(0, 0)));

    expect([factory.isFor(GameId.of('hexa-fit')), factory.isFor(GameId.of('hexa-sort'))]).toEqual([
      true,
      false,
    ]);
    expect(
      factory
        .createBoard(BOARD_ID)
        .coordinates()
        .map((c) => delivered(squareTopology.key(c))),
    ).toEqual(['0,0', '1,0']);
    expect(initial.remaining().map((p) => delivered(p.occupant()))).toEqual(['a']);
    expect(outcome).toBe(Outcome.victory);
    expect(engine.snapshot().scoreSoFar()).toEqual(Score.of(0));
    // The placement gives its `PieceFitted` (#293), then the end of the game.
    const [fitted, ...ended] = engine.takeEvents();
    expect(fitted).toBeInstanceOf(PieceFitted);
    expect(ended.map(dataOf)).toEqual([
      {
        gameId: GameId.of('hexa-fit'),
        matchId: MATCH_ID,
        outcome: Outcome.victory,
        finalScore: Score.of(0),
      },
    ]);
  });

  it('should_give_each_game_its_own_timer_when_the_fit_factory_starts_two_games', () => {
    const clock = new ManualClock();
    const factory = threeDominoFitFactory(clock);
    const first = startVariant(factory);
    const second = startVariant(factory);

    playMove(first.engine, new PlaceFitPiece(A, Turns.of(0), square(0, 0)));
    clock.advance(1_000);

    expect(first.engine.elapsedTime()).toEqual(ElapsedTime.ofMs(1_000));
    expect(second.engine.elapsedTime()).toEqual(ElapsedTime.ofMs(0));
  });

  // Issue #178, the check of APP-FR-08: in Fit, undo and then redo give back the same board.
  // The move count follows #60: the undo gives back the count before the move, and the redo
  // gives back the count after it.
  it('should_give_back_the_same_board_and_move_count_when_a_fit_move_is_undone_and_then_redone', () => {
    const factory = threeDominoFitFactory();
    const { engine } = startVariant(factory);
    const facts = () => {
      const photo = engine.snapshot();
      const { placed, moves } = fitViewData(photo.view());
      return { cells: photo.boardCopy().occupiedCells(), placed, moves };
    };
    const start = facts();
    playMove(engine, new PlaceFitPiece(A, Turns.of(0), square(0, 0)));
    playMove(engine, new PlaceFitPiece(B, Turns.of(0), square(2, 0)));
    const played = facts();

    engine.undo();
    const undone = facts();
    engine.undo();
    engine.redo();
    engine.redo();

    expect(factory.createHistory()).toBeInstanceOf(RedoableHistory);
    expect(undone.moves).toEqual(Moves.of(1));
    expect(facts()).toEqual(played);
    expect(played.moves).toEqual(Moves.of(2));
    expect(played.cells).not.toEqual(start.cells);
    expect([engine.canUndo(), engine.canRedo()]).toEqual([true, false]);
  });
});
