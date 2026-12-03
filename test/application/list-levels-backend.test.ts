/** @jest-environment node */
import type { LevelData } from '../support/contracts/level-repository-contract';
import { ListLevelsBackendTestingApi } from '../support/testing-api/levels/list-levels-backend-testing-api';
import { fitLevelFile } from '../support/variants/hexa-fit/fit-level-file';
import { sortLevelFile } from '../support/variants/hexa-sort/sort-level-file';

// Issue #579, cases R8 and R9: the levels that the use cases read when the backend has levels.
// R8 (LVL-12): `ListLevels` and `StartGame` run over the real `CombinedLevelRepository`, which
// joins the bundled files and the real `ApiLevelRepository` over a stub transport. A backend copy
// of `fit-01` holds the figure of `fit-02` and the order 16, so a list or a start that took it
// would show it. Each case answers the backend before the use cases run.
// R9 (LVL-17): `ListLevels` runs over the real `ApiLevelRepository` alone.

// The bundled `fit-01` comes first and has a figure of 6 cells. The figure of `fit-02` has 7.
const BUNDLED_COPY = { listed: ['fit-01', 'fit-02', 'fit-03'], figure: 6 };

describe('ListLevels and StartGame with a backend copy of a bundled level', () => {
  it('should_start_the_bundled_copy_when_the_backend_copy_has_the_same_version', async () => {
    const api = await new ListLevelsBackendTestingApi()
      .givenABackendCopyOfFit01(1, 1)
      .whenTheLevelsAreListedAndFit01Starts();

    api.thenTheListedAndStartedLevelsAre(BUNDLED_COPY);
  });

  it('should_start_the_bundled_copy_when_the_backend_copy_has_a_lower_version', async () => {
    const api = await new ListLevelsBackendTestingApi()
      .givenABackendCopyOfFit01(2, 1)
      .whenTheLevelsAreListedAndFit01Starts();

    api.thenTheListedAndStartedLevelsAre(BUNDLED_COPY);
  });
});

describe('ListLevels with a backend refresh that fails', () => {
  // The first answer holds `fit-16`. The next refresh, which the first list starts, answers
  // a body that is no answer of the levels. The third request stays pending.
  it('should_list_the_last_good_levels_when_a_later_refresh_answers_a_body_that_cannot_be_read', async () => {
    const api = new ListLevelsBackendTestingApi().givenABackendWhoseFirstAnswerHolds({
      ...fitLevelFile(),
      levelId: 'fit-16',
      order: 16,
    });
    await api.whenTheLevelsAreListed();

    await api
      .givenTheNextRefreshAnswers('<!doctype html><title>Bad gateway</title>')
      .whenTheLevelsAreListed();

    api.thenTheListedIdsOfEachListAre(['fit-16'], ['fit-16']).thenTheBackendWasAskedTimes(3);
  });
});

// Issue #496: the backend answer comes from outside the app. An answer with one level or one
// unavailable id that breaks the common part of the level format counts as a failed refresh,
// so the adapter keeps no part of it and `ListLevels` lists no backend level.
describe('ListLevels with a backend answer that breaks the level format', () => {
  const good = { ...fitLevelFile(), levelId: 'fit-16', order: 16 };
  const { section: _section, ...noSection } = { ...fitLevelFile(), levelId: 'fit-17' };

  it.each([
    { levels: [good, noSection], unavailable: [] },
    { levels: [good, { ...good, levelId: 'fit-17', order: 0 }], unavailable: [] },
    { levels: [good, { ...good, levelId: 'fit-17', version: 0 }], unavailable: [] },
    { levels: [good, { ...good, levelId: ' ' }], unavailable: [] },
    { levels: [good, { ...good, levelId: 'fit-17', topology: 'pentagon' }], unavailable: [] },
    {
      levels: [good],
      unavailable: [{ gameId: 'hexa-fit', levelId: ' ', reason: 'witness-not-exact' }],
    },
  ])(
    'should_list_no_backend_level_when_the_answer_holds_a_level_that_breaks_the_format',
    async ({ levels, unavailable }) => {
      const api = await new ListLevelsBackendTestingApi()
        .givenOnlyTheBackendLevels(levels as unknown as LevelData[], unavailable)
        .whenTheLevelsAreListed();

      api.thenNoLevelIsListed();
    },
  );
});

// Issue #525: a list reads only the common part of a level, and a start reads its section.
// So a level whose section breaks a rule is on the list, and its start fails.
describe('ListLevels and StartGame with a backend level whose section breaks a rule', () => {
  it('should_list_the_level_and_refuse_to_start_it_when_its_section_breaks_a_rule', async () => {
    const api = await new ListLevelsBackendTestingApi()
      .givenOnlyTheBackendLevels([{ ...fitLevelFile(), section: {} }])
      .whenTheLevelsAreListedAndAStartIsAsked('fit-01');

    api
      .thenTheListedIdsAre('fit-01')
      .thenTheUnavailableIdsAre()
      .thenTheStartFailsWith(
        'start-failed',
        'The section of a Fit level needs a figure, pieces, a witness and stars.',
      );
  });
});

describe('ListLevels over the backend levels of two games', () => {
  // Issue #581: one answer of the backend holds the rows of every game. The list of a game
  // gives only its own levels and its own unavailable levels.
  it('should_list_only_the_levels_and_the_unavailable_levels_of_the_game_when_the_answer_holds_two_games', async () => {
    const api = await new ListLevelsBackendTestingApi()
      .givenOnlyTheBackendLevels(
        [
          { ...fitLevelFile(), levelId: 'fit-16', order: 16 },
          { ...sortLevelFile(), levelId: 'sort-16', order: 16 },
        ],
        [
          { gameId: 'hexa-fit', levelId: 'fit-17', reason: 'piece-area-mismatch' },
          { gameId: 'hexa-sort', levelId: 'sort-17', reason: 'piece-area-mismatch' },
        ],
      )
      .whenTheLevelsAreListed();

    api.thenTheListedIdsAre('fit-16').thenTheUnavailableIdsAre('fit-17');
  });
});
