/** @jest-environment node */
import { FailureCode, Result, UseCaseError } from '../../src/application/result';
import {
  LoggedGameTestingApi,
  type LoggedVariant,
} from '../support/testing-api/aspects/logged-game-testing-api';
import { LoggingAspectTestingApi } from '../support/testing-api/aspects/logging-aspect-testing-api';

// One `LoggingAspect` class wraps the generic use cases of the four variants (issue 101,
// APP-NFR-11, classes.md decisions 9 and 37, view 3.1).

const moveFailed = () => new UseCaseError(FailureCode.moveFailed, 'It failed.');
const VARIANTS: LoggedVariant[] = ['hexa-lines', 'hexa-fit', 'hexa-sort', 'hexa-merge'];

describe('LoggingAspect', () => {
  it.each(VARIANTS)(
    'should_log_one_success_entry_for_each_call_when_the_aspect_wraps_the_use_cases_of_a_variant',
    async (variant) => {
      const api = await new LoggedGameTestingApi()
        .givenTwoGamesOf(variant)
        .givenTheWrappedGameHasStarted()
        .whenTheWrappedGamePlays();

      api.thenTheLogHoldsOneSuccessForEachCall();
    },
  );

  it.each(VARIANTS)(
    'should_give_the_answer_of_the_plain_start_when_a_wrapped_game_starts',
    async (variant) => {
      const api = await new LoggedGameTestingApi()
        .givenTwoGamesOf(variant)
        .givenThePlainGameHasStarted()
        .whenTheWrappedGameStarts();

      api.thenItAnswersAsThePlainGame();
    },
  );

  it.each(VARIANTS)(
    'should_give_the_answer_of_the_plain_move_when_a_wrapped_game_plays',
    async (variant) => {
      const api = await new LoggedGameTestingApi()
        .givenTwoGamesOf(variant)
        .givenThePlainGameHasStarted()
        .givenThePlainGameHasPlayed()
        .givenTheWrappedGameHasStarted()
        .whenTheWrappedGamePlays();

      api.thenItAnswersAsThePlainGame();
    },
  );

  it.each(VARIANTS)('should_answer_a_game_in_play_when_a_wrapped_game_starts', async (variant) => {
    const api = await new LoggedGameTestingApi()
      .givenTwoGamesOf(variant)
      .whenTheWrappedGameStarts();

    api.thenTheStartedGameIsPlaying();
  });

  it('should_log_one_entry_for_each_undo_when_the_aspect_wraps_undo_move', async () => {
    const api = await new LoggedGameTestingApi()
      .givenAPlayedMergeGame()
      .givenTheOnlyMoveIsUndone()
      .whenTheLoggedCallRuns();

    api
      .thenItFailsWith(FailureCode.nothingToUndo)
      .thenTheLoggedCallsAre(['UndoMove', 'success'], ['UndoMove', 'failure']);
  });

  // A publisher failure leaves the call a success (decision 29). The success carries the failed
  // delivery, so the one entry of the aspect carries it too (issue #342, decision 37). The Fit
  // move gives two events, `PieceFitted` and `GameEnded` (#293), so two deliveries fail.
  it('should_log_exactly_one_success_entry_that_carries_the_failed_delivery_when_apply_move_answers_with_a_failed_delivery', async () => {
    const api = await new LoggedGameTestingApi()
      .givenAStartedFitGameWhoseEventPublisherFails()
      .whenTheLoggedCallRuns();

    api.thenTheOnlyEntryCarriesTheFailedDeliveries(
      FailureCode.publishFailed,
      FailureCode.publishFailed,
    );
  });

  it('should_log_a_failure_entry_with_the_use_case_error_when_the_inner_use_case_fails', async () => {
    const api = await new LoggedGameTestingApi()
      .givenALinesGameThatNeverStarted()
      .whenTheLoggedCallRuns();

    api.thenItFailsWith(FailureCode.noRunningGame).thenTheOnlyEntryHoldsTheErrorOfTheAnswer();
  });

  describe.each<['success' | 'failure', string, () => Result<number>, string[]]>([
    ['success', 'first', () => Result.success(7), ['elapsedMs', 'outcome', 'useCase']],
    [
      'failure',
      'second',
      () => Result.failure(moveFailed()),
      ['elapsedMs', 'error', 'outcome', 'useCase'],
    ],
  ])('around a use case that answers a %s', (outcome, request, answer, fields) => {
    const wrapped = () => new LoggingAspectTestingApi().givenAUseCaseThatAnswers(answer());

    it('should_return_the_inner_result_unchanged_when_the_aspect_wraps_a_use_case', async () => {
      const api = await wrapped().whenTheLoggedCallRuns(request);

      api.thenEveryAnswerIsTheOneOfItsUseCase();
    });

    it('should_pass_the_request_to_the_inner_use_case_when_the_aspect_wraps_it', async () => {
      const api = await wrapped().whenTheLoggedCallRuns(request);

      api.thenTheUseCasesGotTheRequests([request]);
    });

    it('should_log_one_entry_with_the_name_and_the_outcome_when_the_aspect_wraps_a_use_case', async () => {
      const api = await wrapped().whenTheLoggedCallRuns(request);

      api.thenTheLoggedCallsAre(['Fixed', outcome]);
    });

    // The entry holds data and the duration of the call, never a message (issue #343).
    it('should_put_only_data_and_no_message_in_the_entry_when_the_aspect_logs_a_call', async () => {
      const api = await wrapped().givenAClock().whenTheLoggedCallRuns(request);

      api.thenTheEntriesHoldOnly(fields);
    });
  });

  // The aspect reads the clock before and after the inner call. The one entry of the call
  // carries the time between the two readings, for a success and for a failure (issue #343).
  it.each<['success' | 'failure', number, () => Result<number>]>([
    ['success', 25, () => Result.success(1)],
    ['failure', 40, () => Result.failure(moveFailed())],
    [
      'failure',
      7,
      () => {
        throw new TypeError('The use case has a bug.');
      },
    ],
  ])(
    'should_put_the_duration_of_the_call_in_its_one_entry_when_the_aspect_reads_the_clock',
    async (outcome, ms, answer) => {
      const api = await new LoggingAspectTestingApi()
        .givenAClock()
        .givenAUseCaseThatTakes(ms, answer)
        .whenTheLoggedCallRuns('x', 'Timed');

      api.thenTheOnlyEntryTook(outcome, ms);
    },
  );

  // The entry is frozen, and the error of a failure is frozen too. The logger tries one change of
  // the entry and one change of its error.
  it.each<[number, () => Result<number>]>([
    [1, () => Result.success(1)],
    [2, () => Result.failure(moveFailed())],
  ])(
    'should_refuse_every_change_when_the_logger_tries_to_change_its_entry',
    async (changes, answer) => {
      const api = await new LoggingAspectTestingApi()
        .givenAUseCaseThatAnswers(answer())
        .givenALoggerThatTriesToChangeItsEntry()
        .whenTheLoggedCallRuns();

      api.thenEveryChangeOfTheEntryFails(changes);
    },
  );

  it('should_return_the_result_error_unchanged_when_the_logger_tries_to_change_its_entry', async () => {
    // The error of the entry is the object of the `Result`.
    // `UseCaseError` is frozen, so a logger cannot change what the caller gets.
    const api = await new LoggingAspectTestingApi()
      .givenAUseCaseThatAnswers(Result.failure(moveFailed()))
      .givenALoggerThatTriesToChangeItsEntry()
      .whenTheLoggedCallRuns();

    api
      .thenEveryAnswerIsTheOneOfItsUseCase()
      .thenTheAnswerKeepsItsError(FailureCode.moveFailed, 'It failed.');
  });

  it('should_log_the_inner_call_before_the_outer_call_when_two_aspects_nest', async () => {
    const api = await new LoggingAspectTestingApi()
      .givenAUseCaseThatAnswers(Result.success(3))
      .whenTwoNestedLoggingAspectsRun('Outer', 'Inner');

    api.thenEveryAnswerIsTheOneOfItsUseCase().thenTheLoggedNamesAre('Inner', 'Outer');
  });

  // The log names the call by `name`, so an empty name helps no one (G118.4).
  it.each(['', '  ', '\t'])(
    'should_throw_a_range_error_when_a_logging_aspect_gets_an_empty_or_blank_name',
    async (name) => {
      const api = await new LoggingAspectTestingApi().whenLoggingAspectGetsTheName(name);
      api.thenEachNameIsRefused(1).thenNothingIsLogged();
    },
  );
});

describe('UseCaseAspect', () => {
  // `execute()` never throws to the presenter (classes.md decision 28, G118.2).
  it('should_return_an_unexpected_failure_with_the_cause_when_the_plain_inner_use_case_rejects', async () => {
    const api = await new LoggingAspectTestingApi()
      .givenAUseCaseThatRejects(new TypeError('The use case has a bug.'))
      .whenThePlainAspectRuns();

    api.thenEveryAnswerIsAnUnexpectedFailureOfTheRejection('The use case has a bug.');
  });

  it('should_return_an_unexpected_failure_with_the_cause_when_the_logged_inner_use_case_rejects', async () => {
    const api = await new LoggingAspectTestingApi()
      .givenAUseCaseThatRejects(new TypeError('The use case has a bug.'))
      .whenTheLoggedCallRuns('x', 'Broken');

    api
      .thenEveryAnswerIsAnUnexpectedFailureOfTheRejection('The use case has a bug.')
      .thenTheOnlyEntryIsTheFailureOf('Broken');
  });

  // The log fails after the inner call, so the use case already did its work.
  // The aspect drops the failure of the logger and returns the inner result (issue #343).
  it.each<[Result<number>]>([[Result.success(5)], [Result.failure(moveFailed())]])(
    'should_return_the_inner_result_unchanged_when_the_logger_throws_after_the_call',
    async (answer) => {
      const api = await new LoggingAspectTestingApi()
        .givenAUseCaseThatAnswers(answer)
        .givenALoggerThatThrows()
        .givenAClock()
        .whenTheLoggedCallRuns();

      api
        .thenEveryAnswerIsTheOneOfItsUseCase()
        .thenTheAnswerHasTheShapeOfTheInnerOne()
        .thenTheUseCasesGotTheRequests(['x']);
    },
  );

  // The clock is read after the inner call too, so a clock that fails there rewrites nothing.
  it('should_return_the_inner_result_unchanged_when_the_clock_throws_after_the_call', async () => {
    const api = await new LoggingAspectTestingApi()
      .givenAUseCaseThatAnswers(Result.success(5))
      .givenAClockThatFailsAfterTheFirstReading()
      .whenTheLoggedCallRuns();

    api.thenEveryAnswerIsTheOneOfItsUseCase().thenNothingIsLogged();
  });

  // An exception of the inner use case is a failure of the call, whatever the logger does.
  it('should_return_an_unexpected_failure_when_the_inner_use_case_rejects_and_the_logger_throws', async () => {
    const api = await new LoggingAspectTestingApi()
      .givenAUseCaseThatRejects(new TypeError('The use case has a bug.'))
      .givenALoggerThatThrows()
      .givenAClock()
      .whenTheLoggedCallRuns('x', 'Broken');

    api.thenEveryAnswerIsAnUnexpectedFailureOfTheRejection('The use case has a bug.');
  });

  it.each<[string, () => Result<number>]>([
    ['a', () => Result.success(7)],
    ['b', () => Result.failure(moveFailed())],
  ])(
    'should_return_the_inner_result_unchanged_when_the_plain_aspect_wraps_a_use_case',
    async (request, answer) => {
      const api = await new LoggingAspectTestingApi()
        .givenAUseCaseThatAnswers(answer())
        .whenThePlainAspectRuns(request);
      api.thenEveryAnswerIsTheOneOfItsUseCase();
    },
  );
});
