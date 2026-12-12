/** @jest-environment node */
import { MATCH_ID } from '../support/engine/match-id';
import { GameMoveMother } from '../support/mothers/game-move-mother';
import { MoveAnswerMother } from '../support/mothers/move-answer-mother';
import { GameSessionTestingApi } from '../support/testing-api/game/game-session-testing-api';

// `StartGame` and `ApplyMove` run the four variants through one code path (issue 100,
// APP-FR-03, classes.md decisions 9, 28 and 29). The Testing API reads only `IVariantFactory`.

const session = () => new GameSessionTestingApi();

const VARIANTS = ['hexa-lines', 'hexa-fit', 'hexa-sort', 'hexa-merge'] as const;

describe('StartGame and ApplyMove', () => {
  // `cells` and `freeSpaces` count the spaces of the saved board. Merge starts with two tiles.
  it.each([
    { variant: 'hexa-lines', state: { cells: 0, freeSpaces: 9 } },
    { variant: 'hexa-fit', state: { cells: 0, freeSpaces: 2, elapsedMs: 0, moves: 0 } },
    { variant: 'hexa-sort', state: { cells: 0, freeSpaces: 4, elapsedMs: 0, moves: 0 } },
    { variant: 'hexa-merge', state: { cells: 2, freeSpaces: 5 } },
  ] as const)(
    'should_answer_the_saved_state_of_a_new_game_when_a_variant_starts',
    async ({ variant, state }) => {
      const api = await session().givenAGameOf(variant).whenTheGameStarts();

      api.thenTheAnswerShowsTheSavedState({ outcome: 'playing', score: 0, ...state });
    },
  );

  it.each([
    { variant: 'hexa-lines', state: { outcome: 'playing', score: 1, cells: 1, freeSpaces: 8 } },
    {
      variant: 'hexa-fit',
      state: { outcome: 'victory', score: 0, cells: 2, freeSpaces: 0, elapsedMs: 0, moves: 1 },
    },
    {
      variant: 'hexa-sort',
      state: { outcome: 'playing', score: 0, cells: 1, freeSpaces: 3, elapsedMs: 0, moves: 1 },
    },
    { variant: 'hexa-merge', state: { outcome: 'playing', score: 0, cells: 3, freeSpaces: 4 } },
  ] as const)(
    'should_answer_the_saved_turn_when_a_variant_plays_its_first_move',
    async ({ variant, state }) => {
      const api = await session()
        .givenAGameOf(variant)
        .givenTheGameIsStarted()
        .whenTheFirstValidMoveIsPlayed();

      api.thenTheAnswerShowsTheSavedState(state);
    },
  );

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
    const api = await session().givenALinesGame().givenTheGameIsStarted().whenTheGameStarts();

    api.thenItSucceeds().thenTheRunningGameIsAnotherMatch();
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

  // Only a cast passes no move. The failure code depends on the rules of the variant,
  // so the test checks only that the use case returns a failure and throws nothing.
  it.each(VARIANTS.flatMap((variant) => [undefined, null].map((move) => ({ variant, move }))))(
    'should_return_a_failure_and_keep_the_game_when_the_request_holds_no_move',
    async ({ variant, move }) => {
      const api = await session()
        .givenAGameOf(variant)
        .givenTheGameIsStarted()
        .whenTheMoveIsPlayed(move);

      api.thenItFails().thenTheOldGameIsKept();
    },
  );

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

    api
      .thenItFailsWith('move-failed')
      .thenTheFailureMessageIs('The game cannot accept a move in the victory phase.');
  });

  // The engine saves the turn before it publishes, so the answer shows the saved turn
  // and carries the publisher failure as a failed delivery (issues 132 and #342, G117.2,
  // classes.md decision 29). `ApplyMove` takes no logger: `LoggingAspect` writes the log.
  it('should_return_the_saved_turn_when_the_publisher_throws_after_the_turn_is_saved', async () => {
    const api = await session()
      .givenAFitGameWhoseEventPublisherFails()
      .givenTheGameIsStarted()
      .whenTheFirstValidMoveIsPlayed();

    api
      .thenTheAnswerShowsTheSavedState({
        outcome: 'victory',
        score: 0,
        cells: 2,
        freeSpaces: 0,
        elapsedMs: 0,
        moves: 1,
      })
      .thenTheUndoFlagsAre([true, false, false])
      .thenTheGameIsInThePhase('victory');
  });

  // The first valid Fit move gives two events, `PieceFitted` and `GameEnded` (#293).
  it('should_return_one_publish_failed_delivery_for_each_event_when_the_publisher_throws_after_the_turn_is_saved', async () => {
    const api = await session()
      .givenAFitGameWhoseEventPublisherFails()
      .givenTheGameIsStarted()
      .whenTheFirstValidMoveIsPlayed();

    api.thenTheAnswerHoldsOnePublishFailurePerEvent('The event bus is down.', 2);
  });

  // The field exists only when the publisher refused an event of the turn (decision 29).
  it('should_return_a_move_result_with_no_failed_deliveries_field_when_the_publisher_takes_every_event', async () => {
    const api = await session()
      .givenAFitGame()
      .givenTheGameIsStarted()
      .whenTheFirstValidMoveIsPlayed();

    api.thenTheAnswerHasNoFailedDeliveriesField();
  });

  it('should_answer_the_next_move_as_a_finished_game_does_when_the_publisher_threw_on_the_last_turn', async () => {
    // A finished game refuses the next move. The publisher failure adds no other failure.
    const api = await session()
      .givenAFitGameWhoseEventPublisherFails()
      .givenTheGameIsStarted()
      .givenTheFirstValidMoveIsPlayed()
      .whenTheFirstValidMoveIsPlayed();

    api
      .thenItFailsWith('move-failed')
      .thenTheFailureMessageIs('The game cannot accept a move in the victory phase.');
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
    const api = await session()
      .givenAMergeGame()
      .givenTheGameIsStarted()
      .whenTheCallerChangesTheCellsOfTheAnswer();

    api.thenTheRunningCellsAreAsBeforeTheChange();
  });
});

// Issue #170: a game screen draws every space of the board. So the response carries the free
// spaces of the saved board next to its occupied cells, and the two lists name each space once.
describe('the free spaces of MoveResult', () => {
  it('should_leave_the_engine_unchanged_when_a_caller_changes_the_free_spaces_of_a_move_result', async () => {
    const api = await session()
      .givenAMergeGame()
      .givenTheGameIsStarted()
      .whenTheCallerChangesTheFreeSpacesOfTheAnswer();

    api.thenTheRunningFreeSpacesAreAsBeforeTheChange();
  });
});

// The variant data of `MoveResult` (issue 158, classes.md decisions 14 and 29).
describe('the variant data of MoveResult', () => {
  it('should_give_the_view_of_the_first_state_as_the_payload_when_a_game_that_the_use_cases_do_not_name_starts', async () => {
    const api = await session().givenAFakeGame().whenTheGameStarts();

    api.thenThePayloadIs({ filled: 0 });
  });

  it('should_copy_the_view_of_the_saved_state_into_the_payload_when_the_use_cases_answer_a_game_they_do_not_name', async () => {
    const api = await session()
      .givenAFakeGame()
      .givenTheGameIsStarted()
      .whenTheMoveIsPlayed(GameMoveMother.fake());

    api.thenThePayloadIs({ filled: 1 }).thenThePayloadIsTheViewOfTheRunningGame();
  });

  it.each([
    { variant: 'hexa-lines', payload: MoveAnswerMother.linesStartPayload() },
    { variant: 'hexa-fit', payload: MoveAnswerMother.fitStartPayload() },
    { variant: 'hexa-sort', payload: MoveAnswerMother.sortStartPayload() },
    { variant: 'hexa-merge', payload: MoveAnswerMother.mergeStartPayload() },
  ] as const)(
    'should_give_each_payload_field_its_first_value_when_a_variant_starts',
    async ({ variant, payload }) => {
      const api = await session().givenAGameOf(variant).whenTheGameStarts();

      api.thenThePayloadIs(payload);
    },
  );

  // Done when of issue #245: `MoveResult` keeps its fields and their values. The photo and
  // the view close their fields, and only the inside of `moveResultOf()` changes.
  // `MoveAnswerMother` holds the expected answers: the answers of the code before #245, written out
  // as values. `freeSpaces` joins them since #170.
  it.each([
    { variant: 'hexa-lines', answer: MoveAnswerMother.firstLinesMove() },
    { variant: 'hexa-fit', answer: MoveAnswerMother.firstFitMove() },
    { variant: 'hexa-sort', answer: MoveAnswerMother.firstSortMove() },
    { variant: 'hexa-merge', answer: MoveAnswerMother.firstMergeMove() },
  ] as const)(
    'should_keep_every_field_and_value_of_the_move_result_when_apply_move_plays_the_first_move_of_each_variant',
    async ({ variant, answer }) => {
      const api = await session()
        .givenAGameOf(variant)
        .givenTheGameIsStarted()
        .whenTheFirstValidMoveIsPlayed();

      api.thenTheAnswerIs(answer);
    },
  );

  // Lines is the variant whose state can change through a shared list: it keeps its tray in a list
  // that is not frozen.
  it('should_keep_the_running_game_when_a_caller_changes_the_payload_of_a_move_result', async () => {
    const api = await session()
      .givenALinesGame()
      .givenTheGameIsStarted()
      .whenTheCallerEmptiesTheFirstTraySlotOfTheAnswer();

    api.thenTheViewOfTheRunningGameIs(MoveAnswerMother.linesStartPayload());
  });

  // The flags are `hasUndo`, `canUndo` and `canRedo`.
  it.each([
    { variant: 'hexa-lines', flags: [false, false, false] },
    { variant: 'hexa-fit', flags: [true, false, false] },
    { variant: 'hexa-sort', flags: [false, false, false] },
    { variant: 'hexa-merge', flags: [true, false, false] },
  ] as const)(
    'should_report_whether_the_game_has_undo_when_a_variant_starts',
    async ({ variant, flags }) => {
      const api = await session().givenAGameOf(variant).whenTheGameStarts();

      api.thenTheUndoFlagsAre(flags);
    },
  );

  it.each([
    { variant: 'hexa-lines', flags: [false, false, false] },
    // The one Fit move wins the level, and a finished game has no move to undo.
    { variant: 'hexa-fit', flags: [true, false, false] },
    { variant: 'hexa-sort', flags: [false, false, false] },
    { variant: 'hexa-merge', flags: [true, true, false] },
  ] as const)(
    'should_report_whether_the_move_can_be_undone_when_a_variant_plays_its_first_move',
    async ({ variant, flags }) => {
      const api = await session()
        .givenAGameOf(variant)
        .givenTheGameIsStarted()
        .whenTheFirstValidMoveIsPlayed();

      api.thenTheUndoFlagsAre(flags);
    },
  );

  it('should_report_the_redo_capability_of_the_history_when_a_history_can_redo', async () => {
    const api = await session().givenAFakeGameWhoseHistoryCanRedo().whenTheGameStarts();

    api.thenTheUndoFlagsAre([true, false, true]);
  });
});
