import { wrapInAspects } from '../../../../src/application/aspects/use-case-aspect';
import { NotingAspect, NotingUseCase } from '../../doubles/aspect-doubles';
import { TestingApi } from '../testing-api';

// The Testing API of `wrapInAspects()` (issues #323 and #495). The use case and the aspects note
// each step in one list.
export class AspectChainTestingApi extends TestingApi<number> {
  private readonly events: string[] = [];
  private readonly names: string[] = [];
  private answer = 0;

  givenAUseCaseThatAnswers(value: number): this {
    this.answer = value;
    return this;
  }

  // Adds an aspect to the list of the chain. The first aspect of the list is the outer one.
  givenAnAspect(name: string): this {
    this.names.push(name);
    return this;
  }

  whenTheChainRuns(request: string): Promise<this> {
    const chain = wrapInAspects<string, number>(
      new NotingUseCase(this.events, this.answer),
      this.names.map((name) => (inner) => new NotingAspect(inner, name, this.events)),
    );
    return this.act(() => chain.execute(request));
  }

  thenTheStepsAre(...events: string[]): this {
    expect(this.events).toEqual(events);
    return this;
  }
}
