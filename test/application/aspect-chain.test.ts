import { AspectChainTestingApi } from '../support/testing-api/aspects/aspect-chain-testing-api';

// Issue #323: the composition root gives each use case its aspects through one chain.
// The chain runs from the outside in: the first aspect of the list is the outer one.

describe('wrapInAspects', () => {
  it('should_let_the_outer_aspect_see_the_call_first_and_the_result_last_when_two_aspects_wrap_a_use_case', async () => {
    const api = await new AspectChainTestingApi()
      .givenAUseCaseThatAnswers(7)
      .givenAnAspect('outer')
      .givenAnAspect('inner')
      .whenTheChainRuns('x');

    api
      .thenItSucceedsWith(7)
      .thenTheStepsAre(
        'outer: call',
        'inner: call',
        'use case: x',
        'inner: result',
        'outer: result',
      );
  });
});
