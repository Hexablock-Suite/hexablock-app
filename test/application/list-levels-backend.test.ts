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
// Every level file is invented, so a new or changed bundled level changes no case (issue #639).

describe('ListLevels and StartGame with a backend copy of a bundled level', () => {
  const versions = [
    { bundled: 1, backend: 1 },
    { bundled: 2, backend: 1 },
  ];

  it.each(versions)(
    'should_list_the_bundled_copy_when_the_backend_copy_is_not_newer',
    async ({ bundled, backend }) => {
      const api = await new ListLevelsBackendTestingApi()
        .givenABackendCopyOfFit01(bundled, backend)
        .whenTheLevelsAreListed();

      api.thenTheListedIdsAre('fit-01', 'fit-02', 'fit-03');
    },
  );

  // The bundled figure has 6 cells, and the figure of the backend copy has 7.
  it.each(versions)(
    'should_start_the_bundled_copy_when_the_backend_copy_is_not_newer',
    async ({ bundled, backend }) => {
      const api = await new ListLevelsBackendTestingApi()
        .givenABackendCopyOfFit01(bundled, backend)
        .whenAStartOfTheLevelIsAsked('fit-01');

      api.thenTheStartedFigureHasCells(6);
    },
  );
});

// The first answer of the backend holds `fit-16`. The list of the Given part starts the next
// request. The last list starts the third request, which stays pending.
describe('ListLevels with a backend refresh that fails', () => {
  const listedOnce = () =>
    new ListLevelsBackendTestingApi()
      .givenABackendWhoseFirstAnswerHolds({ ...fitLevelFile(), levelId: 'fit-16', order: 16 })
      .givenTheLevelsWereListed();
  const failures = [
    {
      cause: 'the request is rejected',
      fail: (api: ListLevelsBackendTestingApi) => api.givenTheNextRefreshFails(),
    },
    {
      cause: 'the body cannot be read',
      fail: (api: ListLevelsBackendTestingApi) =>
        api.givenTheNextRefreshAnswers('<!doctype html><title>Bad gateway</title>'),
    },
  ];

  it.each(failures)('should_list_the_last_good_levels_when_a_refresh_fails', async ({ fail }) => {
    const api = await fail(listedOnce()).whenTheLevelsAreListed();

    api.thenTheListedIdsAre('fit-16');
  });

  it.each(failures)('should_write_one_log_entry_when_a_refresh_fails', async ({ fail }) => {
    const api = await fail(listedOnce()).whenTheLevelsAreListed();

    api.thenTheLogHoldsOnlyThe('ApiLevelRepository', 'failure', 'load-failed');
  });

  it.each(failures)(
    'should_ask_the_backend_again_when_the_levels_are_listed_after_a_failed_refresh',
    async ({ fail }) => {
      const api = await fail(listedOnce()).whenTheLevelsAreListed();

      api.thenTheBackendWasAskedTimes(3);
    },
  );
});

// Issues #496 and #484: the backend answer comes from outside the app. A row that breaks the
// common part of the level format is left out, and the app lists the other rows. The row is
// listed as unavailable when its game id and its level id are readable. A bundled copy of the
// same level still wins. Each bad row writes one log entry.
describe('ListLevels with a backend answer that holds a row that cannot be read', () => {
  const good = { ...fitLevelFile(), levelId: 'fit-16', order: 16 };
  const { section: _section, ...noSection } = { ...fitLevelFile(), levelId: 'fit-17' };
  const bad = { ...good, levelId: 'fit-17' };
  const rows = [
    { name: 'a row with no section', row: noSection, unavailable: ['fit-17'] },
    { name: 'a row with the order 0', row: { ...bad, order: 0 }, unavailable: ['fit-17'] },
    { name: 'a row with the version 0', row: { ...bad, version: 0 }, unavailable: ['fit-17'] },
    { name: 'a row with a blank level id', row: { ...bad, levelId: ' ' }, unavailable: [] },
    {
      name: 'a row with an unknown topology',
      row: { ...bad, topology: 'pentagon' },
      unavailable: ['fit-17'],
    },
    { name: 'a row with no readable game id', row: { ...bad, gameId: 7 }, unavailable: [] },
  ];

  it.each(rows)(
    'should_list_the_good_backend_levels_when_one_row_of_the_answer_cannot_be_read',
    async ({ row }) => {
      const api = await new ListLevelsBackendTestingApi()
        .givenOnlyTheBackendLevels([good, row] as unknown as LevelData[])
        .whenTheLevelsAreListed();

      api.thenTheListedIdsAre('fit-16');
    },
  );

  it.each(rows)(
    'should_list_the_bad_level_as_unavailable_when_its_game_id_and_level_id_are_readable',
    async ({ row, unavailable }) => {
      const api = await new ListLevelsBackendTestingApi()
        .givenOnlyTheBackendLevels([good, row] as unknown as LevelData[])
        .whenTheLevelsAreListed();

      api.thenTheUnavailableIdsAre(...unavailable);
    },
  );

  it('should_leave_out_the_entry_and_list_the_good_levels_when_an_unavailable_entry_cannot_be_read', async () => {
    const api = await new ListLevelsBackendTestingApi()
      .givenOnlyTheBackendLevels(
        [good],
        [
          { gameId: 'hexa-fit', levelId: ' ', reason: 'witness-not-exact' },
          { gameId: 'hexa-fit', levelId: 'fit-18', reason: 'witness-not-exact' },
        ],
      )
      .whenTheLevelsAreListed();

    api.thenTheListedIdsAre('fit-16').thenTheUnavailableIdsAre('fit-18');
  });

  it('should_write_one_log_entry_when_a_row_cannot_be_read', async () => {
    const api = await new ListLevelsBackendTestingApi()
      .givenABackendWhoseFirstAnswerHolds(good, noSection as unknown as LevelData)
      .whenTheLevelsAreListed();

    api.thenTheLogHoldsOnlyThe('ApiLevelRepository', 'failure', 'load-failed');
  });

  it('should_keep_the_bundled_level_when_the_backend_row_of_the_same_level_cannot_be_read', async () => {
    const { section: _bundledSection, ...noFit01Section } = fitLevelFile();
    const api = await new ListLevelsBackendTestingApi()
      .givenTheBundledFit01To03AndTheBackendLevels([good, noFit01Section as unknown as LevelData])
      .whenTheLevelsAreListed();

    api.thenTheListedIdsAre('fit-01', 'fit-02', 'fit-03', 'fit-16').thenTheUnavailableIdsAre();
  });
});

// Issue #525: a list reads only the common part of a level, and a start reads its section.
// So a level whose section breaks a rule is on the list, and its start fails.
describe('ListLevels and StartGame with a backend level whose section breaks a rule', () => {
  const withABrokenSection = () =>
    new ListLevelsBackendTestingApi().givenOnlyTheBackendLevels([
      { ...fitLevelFile(), section: {} },
    ]);

  it('should_list_the_level_when_its_section_breaks_a_rule', async () => {
    const api = await withABrokenSection().whenTheLevelsAreListed();

    api.thenTheListedIdsAre('fit-01').thenTheUnavailableIdsAre();
  });

  it('should_refuse_to_start_the_level_when_its_section_breaks_a_rule', async () => {
    const api = await withABrokenSection().whenAStartOfTheLevelIsAsked('fit-01');

    api.thenTheStartFailsWith(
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

// LVL-13 (APP-FR-15, D27): the bundled levels are always listed and start, also when the backend
// does not answer. The request of the backend stays pending during each case, as a request with no
// network does. The Testing API fails a call that waits for it.
describe('ListLevels and StartGame with a backend that does not answer', () => {
  const noAnswer = () => new ListLevelsBackendTestingApi().givenABackendThatDoesNotAnswer();

  it('should_list_the_first_level_open_and_the_others_locked_when_the_backend_does_not_answer', async () => {
    const api = await noAnswer().whenTheLevelsAreListed();

    api
      .thenTheRowsOfTheLastListAre(
        { level: 'fit-01', status: 'open' },
        { level: 'fit-02', status: 'locked' },
        { level: 'fit-03', status: 'locked' },
      )
      .thenTheBackendHasOneUnansweredRequest();
  });

  it('should_list_the_next_level_open_when_a_level_is_won_and_the_backend_does_not_answer', async () => {
    const api = await noAnswer().givenTheWonLevels('fit-01').whenTheLevelsAreListed();

    api.thenTheRowsOfTheLastListAre(
      { level: 'fit-01', status: 'completed', stars: 1 },
      { level: 'fit-02', status: 'open' },
      { level: 'fit-03', status: 'locked' },
    );
  });

  it('should_list_every_level_completed_when_every_level_is_won_and_the_backend_does_not_answer', async () => {
    const api = await noAnswer()
      .givenTheWonLevels('fit-01', 'fit-02', 'fit-03')
      .whenTheLevelsAreListed();

    api.thenTheRowsOfTheLastListAre(
      { level: 'fit-01', status: 'completed', stars: 1 },
      { level: 'fit-02', status: 'completed', stars: 1 },
      { level: 'fit-03', status: 'completed', stars: 1 },
    );
  });

  it.each([
    { level: 'fit-01', won: [] },
    { level: 'fit-02', won: ['fit-01'] },
    { level: 'fit-03', won: ['fit-01', 'fit-02'] },
  ])(
    'should_start_the_level_when_it_is_open_and_the_backend_does_not_answer',
    async ({ level, won }) => {
      const api = await noAnswer()
        .givenTheWonLevels(...won)
        .whenAStartOfTheLevelIsAsked(level);

      api.thenTheLevelStarts();
    },
  );

  it.each([
    { level: 'fit-02', won: [] },
    { level: 'fit-03', won: [] },
    { level: 'fit-03', won: ['fit-01'] },
  ])(
    'should_refuse_to_start_the_level_when_it_is_locked_and_the_backend_does_not_answer',
    async ({ level, won }) => {
      const api = await noAnswer()
        .givenTheWonLevels(...won)
        .whenAStartOfTheLevelIsAsked(level);

      api.thenTheStartIsRefusedWith('level-locked');
    },
  );
});
