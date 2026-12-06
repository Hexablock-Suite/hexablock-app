/** @jest-environment node */
import { GameEnded } from '../../src/domain/engine/events/game-events';
import { MatchId } from '../../src/domain/engine/match-id';
import { Outcome } from '../../src/domain/engine/events/outcome';
import { VictoryPhase } from '../../src/domain/engine/turn/game-phase';
import { hex } from '../../src/domain/engine/geometry/hex-topology';
import { Piece } from '../../src/domain/engine/board/piece';
import { CellNode } from '../../src/domain/engine/geometry/shape-node';
import { ElapsedTime } from '../../src/domain/shared/elapsed-time';
import { GameId } from '../../src/domain/shared/game-id';
import { Moves } from '../../src/domain/shared/moves';
import { Score } from '../../src/domain/shared/score';
import { MergeTile } from '../../src/domain/variants/hexa-merge/merge-tile';
import { ClearedStacks } from '../../src/domain/variants/hexa-sort/cleared-stacks';
import { GoalCount } from '../../src/domain/variants/hexa-sort/goal-count';
import { MATCH_ID } from '../support/engine/match-id';
import { square } from '../support/engine/square-topology';
import { GameMoveMother } from '../support/mothers/game-move-mother';
import { GameSessionTestingApi } from '../support/testing-api/game/game-session-testing-api';
import { VariantRunsTestingApi } from '../support/testing-api/game/variant-runs-testing-api';
import { A } from '../support/variants/hexa-fit/fit-game';
import { PiecePlaced } from '../../src/domain/variants/hexa-lines/piece-placed';
import { red } from '../support/variants/hexa-lines/lines-game';
import { stack } from '../support/variants/hexa-sort/sort-game';
import { PieceFitted } from '../../src/domain/variants/hexa-fit/piece-fitted';
import { StackPlaced } from '../../src/domain/variants/hexa-sort/stack-placed';
import { TileAdded } from '../../src/domain/variants/hexa-merge/tile-added';
import { TilesSlid } from '../../src/domain/variants/hexa-merge/tiles-slid';

// `StartGame` and `ApplyMove` run the four variants through one code path (issue 100,
// APP-FR-03, classes.md decisions 9, 28 and 29). The Testing API reads only `IVariantFactory`.

const session = () => new GameSessionTestingApi();
const variantRuns = () => new VariantRunsTestingApi();

// The id of the first match that the id generator of the variant runs gives.
const FIRST_MATCH = MatchId.of('match-1');

describe('StartGame and ApplyMove', () => {
  it('should_start_and_play_each_variant_through_the_same_path_when_the_use_cases_get_the_four_factories', async () => {
    const api = await variantRuns().whenEachVariantStartsAndPlaysOnce();

    api
      .thenTheGamesAndOutcomesAre(
        ['hexa-lines', Outcome.playing, Outcome.playing],
        ['hexa-fit', Outcome.playing, Outcome.victory],
        ['hexa-sort', Outcome.playing, Outcome.playing],
        ['hexa-merge', Outcome.playing, Outcome.playing],
      )
      .thenEachAnswerShowsTheSavedState(Outcome.playing)
      // Merge starts with two tiles, so the start result carries the cells of the board.
      .thenTheMergeStartCarriesCells(2);
  });

  it('should_return_a_start_failed_failure_and_keep_no_game_when_the_factory_throws', async () => {
    const api = await session().givenAFitGameWhoseFactoryThrows().whenTheGameStarts();

    api
      .thenItFailsWith('start-failed')
      .thenTheFailureMessageIs('The level is broken.')
      .thenNoGameRuns();
  });

  it('should_return_a_start_failed_failure_and_keep_no_game_when_the_sort_level_source_throws_on_the_first_draw', async () => {
    // `SortState.start()` draws the first stack of its source, so the draw error stops the start.
    const api = await session().givenASortGameWhoseSourceThrows().whenTheGameStarts();

    api
      .thenTheFactoryThrowsOnItsFirstState(new RangeError('The level source cannot be read.'))
      .thenItFailsWith('start-failed')
      .thenTheFailureMessageIs('The level source cannot be read.')
      .thenNoGameRuns();
  });

  it('should_return_a_start_failed_failure_and_keep_the_old_game_when_the_factory_throws_while_a_game_runs', async () => {
    const api = await session()
      .givenALinesGame()
      .givenTheGameIsStarted()
      .givenTheFirstValidMoveIsPlayed()
      .whenAStartWithABrokenFactoryRuns();

    api
      .thenItFailsWith('start-failed')
      .thenTheFailureMessageIs('The level is broken.')
      .thenTheOldGameIsKept();
  });

  // Unit R6 of the redesign: each game has its own `MatchId`, which an injected generator gives.
  it('should_open_another_match_when_the_same_variant_starts_again', async () => {
    const api = await session().givenALinesGame().whenTheGameStarts();

    await api.whenTheGameStarts();

    api.thenEveryCallSucceeds().thenTheTwoStartsOpenDifferentMatches();
  });

  // The root only records its event. `ApplyMove` takes it after the turn and delivers it
  // to the publisher port (issue #233, classes.md decisions 25 and 29).
  it('should_deliver_one_game_ended_event_with_the_id_of_the_generator_after_the_turn_when_apply_move_plays_the_last_move', async () => {
    const api = await session()
      .givenAFitGameWhosePublisherReadsThePhase()
      .givenTheGameIsStarted()
      .whenTheFirstValidMoveIsPlayed();

    api
      .thenTheOutcomeIs(Outcome.victory)
      .thenThePublisherReceived([
        {
          gameId: GameId.of('hexa-fit'),
          matchId: MATCH_ID,
          outcome: Outcome.victory,
          finalScore: Score.of(0),
        },
        'victory',
      ])
      .thenTheRunningGameHoldsNoEvent();
  });

  it('should_return_a_start_failed_failure_and_keep_the_old_game_when_the_id_generator_throws', async () => {
    const api = await session()
      .givenALinesGame()
      .givenTheGameIsStarted()
      .whenAStartWithAFailingIdGeneratorRuns();

    api
      .thenItFailsWith('start-failed')
      .thenTheFailureMessageIs('The generator has no id.')
      .thenTheOldGameIsKept();
  });

  it('should_return_a_failure_and_keep_the_game_when_the_request_holds_no_move', async () => {
    // Only a cast passes no move. The failure code depends on the rules of the variant,
    // so the test checks only that the use case returns a failure and throws nothing.
    const api = await variantRuns().whenEachVariantIsAskedToPlayNoMove();

    api.thenEveryNoMoveFailsAndKeepsTheGame();
  });

  it('should_return_a_move_failed_failure_when_the_repository_throws_on_current', async () => {
    const api = await session()
      .givenARepositoryThatCannotRead()
      .whenTheMoveIsPlayed(GameMoveMother.linesPlacement(0, 0));

    api.thenItFailsWith('move-failed').thenTheFailureMessageIs('The repository cannot read.');
  });

  it('should_return_a_start_failed_failure_when_the_repository_throws_on_replace', async () => {
    const api = await session().givenARepositoryThatCannotWrite().whenTheGameStarts();

    api.thenItFailsWith('start-failed').thenTheFailureMessageIs('The repository cannot write.');
  });

  it('should_return_a_move_rejected_failure_and_keep_the_board_when_the_rules_reject_the_move', async () => {
    const api = await session()
      .givenALinesGame()
      .givenTheGameIsStarted()
      .whenTheMoveIsPlayed(GameMoveMother.linesPlacement(9, 9));

    api.thenItFailsWith('move-rejected').thenTheRunningLinesBoardIsUnchanged();
  });

  it('should_return_a_no_running_game_failure_when_apply_move_runs_before_start_game', async () => {
    const api = await session()
      .givenALinesGame()
      .whenTheMoveIsPlayed(GameMoveMother.linesPlacement(0, 0));

    api.thenItFailsWith('no-running-game');
  });

  it('should_return_a_move_failed_failure_and_throw_nothing_when_the_engine_throws', async () => {
    // The game is over after the first Fit move, so a second move makes the engine throw.
    const api = await session()
      .givenAFitGame()
      .givenTheGameIsStarted()
      .givenTheFirstValidMoveIsPlayed()
      .whenTheFirstValidMoveIsPlayed();

    api.thenItFailsWith('move-failed').thenTheFailureMessageMatches(/cannot accept a move/);
  });

  // The engine saves the turn before it publishes, so the answer shows the saved turn
  // and carries the publisher failure as a failed delivery (issues 132 and #342, G117.2,
  // classes.md decision 29). `ApplyMove` takes no logger: `LoggingAspect` writes the log.
  // The first valid Fit move gives two events, `PieceFitted` and `GameEnded` (#293), and each
  // publish throws.
  it('should_return_the_saved_turn_with_one_publish_failed_delivery_for_each_event_when_the_publisher_throws_after_the_turn_is_saved', async () => {
    const api = await session()
      .givenAFitGameWhoseEventPublisherFails()
      .givenTheGameIsStarted()
      .whenTheFirstValidMoveIsPlayed();

    api
      .thenTheAnswerShowsTheSavedTurn({
        outcome: Outcome.victory,
        canUndo: false,
        canRedo: false,
        hasUndo: true,
        elapsedMs: ElapsedTime.ofMs(0),
        moves: Moves.of(1),
      })
      .thenTheGameIsInThePhase(VictoryPhase.instance)
      .thenTheAnswerHoldsOnePublishFailurePerEvent('The event bus is down.', 2);
  });

  // A turn whose events all reach the publisher keeps the fields of decision 29 and no other.
  it('should_return_a_move_result_with_no_failed_deliveries_field_when_the_publisher_takes_every_event', async () => {
    const api = await session()
      .givenAFitGame()
      .givenTheGameIsStarted()
      .whenTheFirstValidMoveIsPlayed();

    api.thenTheAnswerHasTheFields(
      'canRedo',
      'canUndo',
      'cells',
      'elapsedMs',
      'events',
      'freeSpaces',
      'hasUndo',
      'moves',
      'outcome',
      'payload',
      'points',
      'score',
    );
  });

  it('should_answer_the_next_move_as_a_finished_game_does_when_the_publisher_threw_on_the_last_turn', async () => {
    // A finished game refuses the next move. The publisher failure adds no other failure.
    const api = await variantRuns().whenTwoFitMovesArePlayedWithAFailingAndAWorkingPublisher();

    api
      .thenBothPublishersGiveTheSameAnswers()
      .thenTheAnswersWithTheWorkingPublisherAre(
        ['success', Outcome.victory],
        ['failure', 'move-failed', 'The game cannot accept a move in the victory phase.'],
      );
  });

  it('should_return_a_move_failed_failure_and_publish_nothing_when_the_rules_throw_before_the_turn_is_saved', async () => {
    const api = await session()
      .givenAStartedFakeGameWhoseRulesThrowBeforeTheTurnIsSaved()
      .whenTheMoveIsPlayed(GameMoveMother.fake());

    api
      .thenItFailsWith('move-failed')
      .thenTheFailureMessageIs('The rules broke.')
      .thenTheFakeGameSavedNothing()
      .thenNothingIsPublished();
  });

  it('should_leave_the_engine_unchanged_when_a_caller_changes_the_cells_of_a_move_result', async () => {
    const api = await session().givenAMergeGame().whenTheGameStarts();

    await api.whenTheCallerChangesTheCellsOfTheAnswer();

    api
      .thenTheRunningCellsAreAsBeforeTheChange()
      .thenTheAnswerHasTheFields(
        'canRedo',
        'canUndo',
        'cells',
        'freeSpaces',
        'hasUndo',
        'outcome',
        'payload',
        'score',
      );
  });
});

// Issue #170: a game screen draws every space of the board. So the response carries the free
// spaces of the saved board next to its occupied cells, and the two lists name each space once.
describe('the free spaces of MoveResult', () => {
  it('should_carry_the_free_spaces_of_the_saved_board_when_each_variant_starts_and_plays', async () => {
    const api = await variantRuns().whenEachVariantStartsAndPlaysWithItsSpacesCounted();

    api
      .thenEveryAnswerNamesTheFreeSpacesOfTheSavedBoard()
      // The Merge board of the test has 7 spaces and starts with two tiles, so 5 spaces are free.
      .thenTheMergeStartOffersFreeSpaces(5);
  });

  it('should_leave_the_engine_unchanged_when_a_caller_changes_the_free_spaces_of_a_move_result', async () => {
    const api = await session().givenAMergeGame().whenTheGameStarts();

    await api.whenTheCallerChangesTheFreeSpacesOfTheAnswer();

    api.thenTheRunningFreeSpacesAreAsBeforeTheChange();
  });
});

// The variant data of `MoveResult` (issue 158, classes.md decisions 14 and 29).
describe('the variant data of MoveResult', () => {
  it('should_copy_the_view_of_the_saved_state_into_the_payload_when_the_use_cases_answer_a_game_they_do_not_name', async () => {
    const api = await session().givenAFakeGame().whenTheGameStarts();

    await api.whenTheMoveIsPlayed(GameMoveMother.fake());

    api
      .thenThePayloadsAre({ filled: 0 }, { filled: 1 })
      .thenTheLastPayloadIsTheViewOfTheRunningGame();
  });

  it('should_give_each_payload_field_the_value_of_the_state_when_each_variant_starts_and_plays', async () => {
    const api = await variantRuns().whenEachVariantStartsAndPlaysOnce();

    api.thenEachPayloadFieldHasTheValueOfItsState([A]);
  });

  // Done when of issue #245: `MoveResult` keeps its fields and their values. The photo and
  // the view close their fields, and only the inside of `moveResultOf()` changes.
  // The expected answers are the answers of the code before #245, written out as values.
  // `freeSpaces` joins them since #170: the free spaces of the board, in the order of its shape.
  // A view keeps its fields private, so the test compares the data that the view delivers.
  it('should_keep_every_field_and_value_of_the_move_result_when_apply_move_plays_the_first_move_of_each_variant', async () => {
    const fields = [
      'canRedo',
      'canUndo',
      'cells',
      'freeSpaces',
      'hasUndo',
      'outcome',
      'payload',
      'points',
      'score',
    ];
    const single = new Piece(new CellNode(square(0, 0)), red);

    const api = await variantRuns().whenEachVariantStartsAndPlaysOnce();

    // Since #180 Fit and Sort also carry their move count (D26), and since #46 Sort its time.
    // Since #189 the answer of `ApplyMove` carries the events of the turn.
    const played = [...fields, 'events'].sort();
    api
      .thenThePlayedAnswersHaveTheFields(
        played,
        [...played, 'elapsedMs', 'moves'].sort(),
        [...played, 'elapsedMs', 'moves'].sort(),
        played,
      )
      .thenTheLinesMoveAnswers({
        cells: [[square(0, 0), red]],
        freeSpaces: [
          square(1, 0),
          square(2, 0),
          square(0, 1),
          square(1, 1),
          square(2, 1),
          square(0, 2),
          square(1, 2),
          square(2, 2),
        ],
        score: Score.of(1),
        // The point of the placed cell, the only point of the turn (#294).
        points: Score.of(1),
        outcome: Outcome.playing,
        canUndo: false,
        canRedo: false,
        hasUndo: false,
        payload: { tray: [single, single] },
        // The placement clears no line, so its only event is `PiecePlaced` (#293).
        events: [expect.any(PiecePlaced)],
      })
      .thenTheFitMoveAnswers({
        cells: [
          [square(0, 0), A],
          [square(1, 0), A],
        ],
        freeSpaces: [],
        score: Score.of(0),
        // Hexa Fit has no points, so its turn adds none (#294).
        points: Score.of(0),
        outcome: Outcome.victory,
        canUndo: false,
        canRedo: false,
        hasUndo: true,
        payload: { remaining: [], placed: [A], moves: Moves.of(1) },
        elapsedMs: ElapsedTime.ofMs(0),
        moves: Moves.of(1),
        // The piece fills the figure: one `PieceFitted` (#293), then the end of the game.
        events: [
          new PieceFitted(GameId.of('hexa-fit'), FIRST_MATCH, [square(0, 0), square(1, 0)]),
          new GameEnded(GameId.of('hexa-fit'), FIRST_MATCH, Outcome.victory, Score.of(0)),
        ],
      })
      .thenTheSortMoveAnswers({
        cells: [[square(0, 0), stack('red')]],
        freeSpaces: [square(1, 0), square(0, 1), square(1, 1)],
        score: Score.of(0),
        // Hexa Sort has no points, so its turn adds none (#294).
        points: Score.of(0),
        outcome: Outcome.playing,
        canUndo: false,
        canRedo: false,
        hasUndo: false,
        payload: {
          tray: [undefined, stack('blue'), undefined],
          goalsDone: ClearedStacks.of(0),
          goalsNeeded: GoalCount.of(5),
        },
        moves: Moves.of(1),
        elapsedMs: ElapsedTime.ofMs(0),
        events: [new StackPlaced(GameId.of('hexa-sort'), FIRST_MATCH, square(0, 0))],
      })
      .thenTheMergeMoveAnswers({
        cells: [
          [hex(1, 0), MergeTile.of(2)],
          [hex(0, 1), MergeTile.of(4)],
          [hex(1, -1), MergeTile.of(2)],
        ],
        freeSpaces: [hex(-1, 0), hex(-1, 1), hex(0, -1), hex(0, 0)],
        score: Score.of(0),
        // The first slide merges no tile, so its turn adds no point (#294).
        points: Score.of(0),
        outcome: Outcome.playing,
        canUndo: true,
        canRedo: false,
        hasUndo: true,
        payload: { targetReached: false },
        // The slide moves the tiles and adds one, with no merge (#293).
        events: [expect.any(TilesSlid), expect.any(TileAdded)],
      });
  });

  it('should_keep_the_running_game_when_a_caller_changes_the_payload_of_a_move_result', async () => {
    const api = await variantRuns().whenACallerTriesToChangeThePayloadOfEachVariant();

    api.thenEveryRunningGameIsUnchanged();
  });

  it('should_report_the_undo_of_each_variant_when_it_starts_and_plays', async () => {
    const api = await variantRuns().whenEachVariantStartsAndPlaysOnce();

    api.thenTheUndoReportsAre(
      ['hexa-lines', false, false, false, false, false],
      // The one Fit move wins the level, and a finished game has no move to undo.
      ['hexa-fit', true, false, true, false, false],
      ['hexa-sort', false, false, false, false, false],
      ['hexa-merge', true, false, true, true, false],
    );
  });

  it('should_report_the_redo_capability_of_the_history_when_a_history_can_redo', async () => {
    const api = await session().givenAFakeGameWhoseHistoryCanRedo().whenTheGameStarts();

    api.thenTheUndoFlagsAre([true, false, true]);
  });
});
