import type { Logger } from '../../../../src/application/aspects/logger';
import { LoggingAspect } from '../../../../src/application/aspects/logging-aspect';
import { UseCaseAspect } from '../../../../src/application/aspects/use-case-aspect';
import { FailureCode, Result } from '../../../../src/application/result';
import type { UseCase } from '../../../../src/application/use-case';
import type { Clock } from '../../../../src/domain/engine/turn/clock';
import { ElapsedTime } from '../../../../src/domain/shared/elapsed-time';
import { errorOf } from '../../application/game-use-cases';
import { RecordingLogger } from '../../application/recording-logger';
import {
  ChangingLogger,
  FailingLaterClock,
  FixedUseCase,
  PassThroughAspect,
  RejectingUseCase,
  ThrowingLogger,
  TimedUseCase,
} from '../../doubles/aspect-doubles';
import { ManualClock } from '../../engine/manual-clock';
import { TestingApi } from '../testing-api';

// The Testing API of `LoggingAspect` and of the base `UseCaseAspect` around an inner use case with
// a fixed behavior (issues #101, #343 and #495).
export class LoggingAspectTestingApi extends TestingApi<number> {
  private readonly log = new RecordingLogger();
  private readonly changing = new ChangingLogger();
  private logger: Logger = this.log;
  private readonly time = new ManualClock();
  private clock: Clock | undefined;
  private inner: UseCase<string, number> = new FixedUseCase(Result.success(1));
  private readonly fixed: FixedUseCase[] = [];
  private readonly called: FixedUseCase[] = [];
  private lastAspect: unknown;
  private thrown: unknown;
  private readonly refusals: unknown[] = [];

  givenAUseCaseThatAnswers(result: Result<number>): this {
    const useCase = new FixedUseCase(result);
    this.fixed.push(useCase);
    this.inner = useCase;
    return this;
  }

  givenAUseCaseThatRejects(thrown: unknown): this {
    this.thrown = thrown;
    this.inner = new RejectingUseCase(thrown);
    return this;
  }

  // The use case takes `ms` milliseconds of the clock, then gives `answer()`.
  givenAUseCaseThatTakes(ms: number, answer: () => Result<number>): this {
    this.inner = new TimedUseCase(this.time, ms, answer);
    return this;
  }

  givenAClock(): this {
    this.clock = this.time;
    return this;
  }

  givenAClockThatFailsAfterTheFirstReading(): this {
    this.clock = new FailingLaterClock();
    return this;
  }

  givenALoggerThatThrows(): this {
    this.logger = new ThrowingLogger();
    return this;
  }

  givenALoggerThatTriesToChangeItsEntry(): this {
    this.logger = this.changing;
    return this;
  }

  whenTheLoggedCallRuns(request = 'x', name = 'Fixed'): Promise<this> {
    return this.running(this.logged(this.inner, name), request);
  }

  whenThePlainAspectRuns(request = 'x'): Promise<this> {
    return this.running(new PassThroughAspect(this.inner), request);
  }

  // A logging aspect with the name `outer` around a logging aspect with the name `inner`.
  whenTwoNestedLoggingAspectsRun(outer: string, inner: string): Promise<this> {
    return this.running(this.logged(this.logged(this.inner, inner), outer), 'x');
  }

  // Builds one logging aspect for each name of `names` and keeps each thrown value.
  async whenLoggingAspectsGetTheNames(...names: string[]): Promise<this> {
    await this.arranged();
    for (const name of names) {
      try {
        this.logged(this.inner, name);
      } catch (thrown) {
        this.refusals.push(thrown);
      }
    }
    return this;
  }

  thenEveryAnswerIsTheOneOfItsUseCase(): this {
    this.results().forEach((result, call) => expect(result).toBe(this.called[call]!.result));
    return this;
  }

  // One list of requests for each use case of `givenAUseCaseThatAnswers()`, in call order.
  thenTheUseCasesGotTheRequests(...requests: string[][]): this {
    expect(this.fixed.map((useCase) => useCase.requests)).toEqual(requests);
    return this;
  }

  thenTheAnswerHasTheShapeOfTheInnerOne(): this {
    expect(Object.keys(this.result()).sort()).toEqual(
      Object.keys(this.called.at(-1)!.result).sort(),
    );
    return this;
  }

  thenTheAnswerKeepsItsError(code: FailureCode, message: string): this {
    expect([this.error().code, this.error().message]).toEqual([code, message]);
    return this;
  }

  // Each answer is an `unexpected-failure` with the message and the cause of the rejection.
  thenEveryAnswerIsAnUnexpectedFailureOfTheRejection(message: string): this {
    for (const result of this.results()) {
      const error = errorOf(result);
      expect([error.code, error.message]).toEqual([FailureCode.unexpectedFailure, message]);
      expect(error.cause).toBe(this.thrown);
    }
    return this;
  }

  thenTheLoggedNamesAre(...names: string[]): this {
    expect(this.log.entries.map(({ useCase }) => useCase)).toEqual(names);
    return this;
  }

  thenTheLoggedCallsAre(...calls: [string, 'success' | 'failure'][]): this {
    expect(this.log.entries.map(({ useCase, outcome }) => [useCase, outcome])).toEqual(calls);
    return this;
  }

  thenNothingIsLogged(): this {
    expect(this.log.entries).toEqual([]);
    return this;
  }

  // The one entry is the failure of the last answer, with no time.
  thenTheOnlyEntryIsTheFailureOf(name: string): this {
    expect(this.log.entries).toEqual([{ useCase: name, outcome: 'failure', error: this.error() }]);
    return this;
  }

  // The one entry has the outcome, the duration and the error of the last answer.
  thenTheOnlyEntryTook(outcome: 'success' | 'failure', ms: number): this {
    const result = this.result();
    expect(this.log.entries).toHaveLength(1);
    expect(this.log.entries[0]!.outcome).toBe(outcome);
    expect(this.log.entries[0]!.elapsedMs?.equals(ElapsedTime.ofMs(ms))).toBe(true);
    expect(this.log.entries[0]!.error).toBe(result.ok ? undefined : result.error);
    return this;
  }

  // The sorted field names of each entry.
  thenTheEntriesHoldOnly(...fields: string[][]): this {
    expect(this.log.entries.map((entry) => Object.keys(entry).sort())).toEqual(fields);
    return this;
  }

  thenEveryEntryIsFrozenWithItsTime(): this {
    expect(this.log.entries.every((entry) => entry.elapsedMs instanceof ElapsedTime)).toBe(true);
    expect(this.log.entries.every((entry) => Object.isFrozen(entry))).toBe(true);
    return this;
  }

  thenEveryChangeOfTheEntryFails(changes: number): this {
    expect(this.changing.writeErrors).toHaveLength(changes);
    expect(this.changing.writeErrors.every((error) => error instanceof TypeError)).toBe(true);
    return this;
  }

  thenTheOuterAspectIsAUseCaseAspect(): this {
    expect(this.lastAspect).toBeInstanceOf(UseCaseAspect);
    return this;
  }

  thenEachNameIsRefused(count: number): this {
    expect(this.refusals).toHaveLength(count);
    for (const refusal of this.refusals) {
      expect(refusal).toEqual(new RangeError('A logging aspect needs a name.'));
    }
    return this;
  }

  private logged(inner: UseCase<string, number>, name: string): LoggingAspect<string, number> {
    return new LoggingAspect(inner, this.logger, name, this.clock);
  }

  private running(aspect: UseCase<string, number>, request: string): Promise<this> {
    this.lastAspect = aspect;
    if (this.inner instanceof FixedUseCase) this.called.push(this.inner);
    return this.act(() => aspect.execute(request));
  }
}
