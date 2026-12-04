import type { FailureCode, Result, UseCaseError } from '../../../src/application/result';
import { errorOf, valueOf } from '../application/game-use-cases';

// One step of the Given part that needs time, such as a seed of a store.
type Step = () => void | Promise<void>;

// The base of every Testing API (issue #495). A Testing API is a Builder.
// A `given...` method returns `this`. A `when...` method is `async` and returns `Promise<this>`.
// A `then...` method asserts and returns `this`. The doubles are private fields of a subclass.
// `TValue` is the value of a success of the use case.
export abstract class TestingApi<TValue = unknown> {
  private readonly pending: Step[] = [];
  private readonly answers: Result<TValue>[] = [];

  // Keeps `step` for the next `when...` method. So a `given...` method with async work returns `this`.
  protected arrange(step: Step): this {
    this.pending.push(step);
    return this;
  }

  // Runs the kept steps in the order of the `given...` calls. Each step runs one time.
  protected async arranged(): Promise<void> {
    for (const step of this.pending.splice(0)) await step();
  }

  // The body of a `when...` method: it arranges, runs `call`, keeps the answer and observes.
  protected async act(call: () => Promise<Result<TValue>>): Promise<this> {
    await this.arranged();
    this.answers.push(await call());
    await this.observe();
    return this;
  }

  // A subclass reads stored data here, so its `then...` methods stay synchronous.
  protected observe(): Promise<void> {
    return Promise.resolve();
  }

  // The answer of every `when...` call, in call order.
  protected results(): readonly Result<TValue>[] {
    return this.answers;
  }

  // The answer of the last `when...` call.
  protected result(): Result<TValue> {
    const result = this.answers.at(-1);
    if (result === undefined) throw new RangeError('No when method ran.');
    return result;
  }

  protected value(): TValue {
    return valueOf(this.result());
  }

  protected error(): UseCaseError {
    return errorOf(this.result());
  }

  thenItSucceeds(): this {
    expect(this.result().ok).toBe(true);
    return this;
  }

  thenItSucceedsWith(value: TValue): this {
    expect(this.result()).toEqual({ ok: true, value });
    return this;
  }

  thenItFailsWith(code: FailureCode): this {
    const result = this.result();
    expect(result.ok ? undefined : result.error.code).toBe(code);
    return this;
  }

  thenTheFailureMessageIs(message: string): this {
    expect(this.error().message).toBe(message);
    return this;
  }
}
