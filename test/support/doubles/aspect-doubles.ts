import type { Logger, UseCaseLogEntry } from '../../../src/application/aspects/logger';
import { UseCaseAspect } from '../../../src/application/aspects/use-case-aspect';
import { Result } from '../../../src/application/result';
import type { UseCase } from '../../../src/application/use-case';
import type { Clock } from '../../../src/domain/engine/turn/clock';
import type { ClockReading } from '../../../src/domain/engine/turn/clock-reading';
import { ManualClock } from '../engine/manual-clock';

// The doubles of the generic aspect tests (issues #101, #323 and #495). An aspect wraps any use
// case, so these cases need an inner use case with a fixed behavior.

// A use case that records each request and answers with a fixed `Result`.
export class FixedUseCase implements UseCase<string, number> {
  readonly requests: string[] = [];

  constructor(readonly result: Result<number>) {}

  async execute(request: string): Promise<Result<number>> {
    this.requests.push(request);
    return this.result;
  }
}

// A use case that moves the clock by `ms` milliseconds, then gives the answer of `answer()`.
// An answer that throws makes the use case reject, as a use case with a bug would.
export class TimedUseCase implements UseCase<string, number> {
  constructor(
    private readonly clock: ManualClock,
    private readonly ms: number,
    private readonly answer: () => Result<number>,
  ) {}

  async execute(_request: string): Promise<Result<number>> {
    this.clock.advance(this.ms);
    return this.answer();
  }
}

// A use case that breaks its promise and rejects, as a use case with a bug would.
export class RejectingUseCase implements UseCase<string, number> {
  constructor(private readonly thrown: unknown) {}

  async execute(_request: string): Promise<Result<number>> {
    throw this.thrown;
  }
}

// A use case that records its call in a shared list of events and answers with a success.
export class NotingUseCase implements UseCase<string, number> {
  constructor(
    private readonly events: string[],
    private readonly value: number,
  ) {}

  async execute(request: string): Promise<Result<number>> {
    this.events.push(`use case: ${request}`);
    return Result.success(this.value);
  }
}

// An aspect that notes in a shared list of events when it sees the call and when it sees the result.
export class NotingAspect extends UseCaseAspect<string, number> {
  constructor(
    inner: UseCase<string, number>,
    private readonly name: string,
    private readonly events: string[],
  ) {
    super(inner);
  }

  protected override async around(request: string): Promise<Result<number>> {
    this.events.push(`${this.name}: call`);
    const result = await super.around(request);
    this.events.push(`${this.name}: result`);
    return result;
  }
}

// The plain Decorator: it adds no concern, so it shows what the base class does.
export class PassThroughAspect<TRequest, TResponse> extends UseCaseAspect<TRequest, TResponse> {}

// A clock that gives its first reading and throws on each later reading.
export class FailingLaterClock implements Clock {
  private readonly clock = new ManualClock();
  private reads = 0;

  now(): ClockReading {
    this.reads += 1;
    if (this.reads > 1) throw new Error('The clock is gone.');
    return this.clock.now();
  }
}

// A logger whose adapter fails on every write.
export class ThrowingLogger implements Logger {
  log(_entry: UseCaseLogEntry): void {
    throw new Error('The log disk is full.');
  }
}

// A logger that tries to change the entry and its error. It keeps the error of each write.
export class ChangingLogger implements Logger {
  readonly writeErrors: unknown[] = [];

  log(entry: UseCaseLogEntry): void {
    this.tryWrite(() => Object.assign(entry, { useCase: 'Changed' }));
    this.tryWrite(() => Object.assign(entry.error ?? {}, { code: 'changed' }));
  }

  private tryWrite(write: () => void): void {
    try {
      write();
    } catch (error) {
      this.writeErrors.push(error);
    }
  }
}
