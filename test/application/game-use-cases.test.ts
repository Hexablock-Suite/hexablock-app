/** @jest-environment node */
import { MATCH_ID } from '../support/engine/match-id';
import { GameMoveMother } from '../support/mothers/game-move-mother';
import { MoveAnswerMother } from '../support/mothers/move-answer-mother';
import { GameSessionTestingApi } from '../support/testing-api/game/game-session-testing-api';
import { VariantRunsTestingApi } from '../support/testing-api/game/variant-runs-testing-api';
import { A } from '../support/variants/hexa-fit/fit-game';

// `StartGame` and `ApplyMove` run the four variants through one code path (issue 100,
// APP-FR-03, classes.md decisions 9, 28 and 29). The Testing API reads only `IVariantFactory`.

const session = () => new GameSessionTestingApi();
const variantRuns = () => new VariantRunsTestingApi();

describe('StartGame and ApplyMove', () => {
  it('should_start_and_play_each_variant_through_the_same_path_when_the_use_cases_get_the_four_factories', async () => {
    const api = await variantRuns().whenEachVariantStartsAndPlaysOnce();

    api
      .thenTheGamesAndOutcomesAre(
        ['hexa-lines', 'playing', 'playing'],
        ['hexa-fit', 'playing', 'victory'],
        ['hexa-sort', 'playing', 'playing'],
        ['hexa-merge', 'playing', 'playing'],
      )
      .thenEachAnswerShowsTheSavedState('playing')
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
      .thenTheOutcomeIs('victory')
      .thenThePublisherReceived([
        { gameId: 'hexa-fit', matchId: MATCH_ID, outcome: 'victory', finalScore: 0 },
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
        outcome: 'victory',
        canUndo: false,
        canRedo: false,
        hasUndo: true,
        elapsedMs: 0,
        moves: 1,
      })
      .thenTheGameIsInThePhase('victory')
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
        ['success', 'victory'],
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
  // `MoveAnswerMother` holds the expected answers: the answers of the code before #245, written out
  // as values. `freeSpaces` joins them since #170.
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
      .thenTheLinesMoveAnswers(MoveAnswerMother.firstLinesMove())
      .thenTheFitMoveAnswers(MoveAnswerMother.firstFitMove())
      .thenTheSortMoveAnswers(MoveAnswerMother.firstSortMove())
      .thenTheMergeMoveAnswers(MoveAnswerMother.firstMergeMove());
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
