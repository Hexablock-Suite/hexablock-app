/** @jest-environment node */
import type { LevelData } from '../support/contracts/level-repository-contract';
import { LevelFileMother } from '../support/mothers/level-file-mother';
import { ListLevelsBackendTestingApi } from '../support/testing-api/levels/list-levels-backend-testing-api';
import { fitLevelFile } from '../support/variants/hexa-fit/fit-level-file';
import { sortLevelFile } from '../support/variants/hexa-sort/sort-level-file';

// Issue #579, cases R8 and R9: the levels that the use cases read when the backend has levels.
// R8 (LVL-12): `ListLevels` and `StartGame` run over the real `CombinedLevelRepository`, which
// joins the bundled files and the real `ApiLevelRepository` over a stub transport. A backend copy
// of `fit-01` holds the figure of `fit-02` and the order 16, so a list or a start that took it
// would show it. Each case answers the backend before the use cases run.
// R9 (LVL-17): `ListLevels` runs over the real `ApiLevelRepository` alone.
// Only the cases of a backend copy of a bundled level read the bundled files `fit-01` to `fit-03`:
// their rule says which copy of a bundled level wins (LVL-12). Every other case lists invented
// level files, so a new or changed bundled level changes none of them (issue #639).

// The bundled `fit-01` comes first and has a figure of 6 cells. The figure of `fit-02` has 7.
const BUNDLED_COPY = { listed: ['fit-01', 'fit-02', 'fit-03'], figure: 6 };

describe('ListLevels and StartGame with a backend copy of a bundled level', () => {
  it('should_list_the_bundled_copy_when_the_backend_copy_has_the_same_version', async () => {
    const api = await new ListLevelsBackendTestingApi()
      .givenABackendCopyOfFit01(1, 1)
      .whenTheLevelsAreListed();

    api.thenTheListedIdsAre(...BUNDLED_COPY.listed);
  });

  it('should_list_the_bundled_copy_when_the_backend_copy_has_a_lower_version', async () => {
    const api = await new ListLevelsBackendTestingApi()
      .givenABackendCopyOfFit01(2, 1)
      .whenTheLevelsAreListed();

    api.thenTheListedIdsAre(...BUNDLED_COPY.listed);
  });

  it.each([
    [1, 1],
    [2, 1],
  ])(
    'should_start_the_bundled_figure_when_the_backend_copy_is_not_newer',
    async (bundled, backend) => {
      const api = new ListLevelsBackendTestingApi().givenABackendCopyOfFit01(bundled, backend);
      await api.whenAStartOfTheLevelIsAsked('fit-01');
      api.thenTheStartedFigureHasCells(BUNDLED_COPY.figure);
    },
  );
});

describe('ListLevels with a backend refresh that fails', () => {
  // The refresh and LVL-13 journeys are approved ordered exceptions (#637,
  // issuecomment-7648919819).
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

  // The refresh that the first list starts fails. The third request stays pending.
  it.each([
    {
      cause: 'the request is rejected',
      fail: (api: ListLevelsBackendTestingApi) => api.givenTheNextRefreshFails(),
    },
    {
      cause: 'the body cannot be read',
      fail: (api: ListLevelsBackendTestingApi) => api.givenTheNextRefreshAnswers('<!doctype html>'),
    },
  ])(
    'should_write_one_log_entry_and_keep_the_last_good_levels_when_a_refresh_fails',
    async ({ fail }) => {
      const api = new ListLevelsBackendTestingApi().givenABackendWhoseFirstAnswerHolds({
        ...fitLevelFile(),
        levelId: 'fit-16',
        order: 16,
      });
      await api.whenTheLevelsAreListed();

      await fail(api).whenTheLevelsAreListed();

      api
        .thenTheListedIdsOfEachListAre(['fit-16'], ['fit-16'])
        .thenTheLogHoldsOnlyThe('ApiLevelRepository', 'failure', 'load-failed');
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
  it('should_list_the_level_when_its_section_breaks_a_rule', async () => {
    const api = await new ListLevelsBackendTestingApi()
      .givenOnlyTheBackendLevels([{ ...fitLevelFile(), section: {} }])
      .whenTheLevelsAreListed();

    api.thenTheListedIdsAre('fit-01').thenTheUnavailableIdsAre();
  });

  it('should_refuse_to_start_the_level_when_its_section_breaks_a_rule', async () => {
    const api = new ListLevelsBackendTestingApi().givenOnlyTheBackendLevels([
      { ...fitLevelFile(), section: {} },
    ]);
    await api.whenAStartOfTheLevelIsAsked('fit-01');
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
// fails or does not answer. The transport of the backend keeps its request pending while the
// calls run, as a request with no network does, and no call of `ListLevels` or `StartGame`
// waits for it. The case drains the local work of the first list to the quiescence of the
// scheduler under the fake timers of Jest, holds the request of the backend pending at that
// checkpoint, and answers it only then; the later calls run while the request that they
// started stays pending, which the case settles after itself, so no request hangs (#48).
describe('ListLevels and StartGame while the answer of the backend stays pending', () => {
  let api: ListLevelsBackendTestingApi | undefined;

  afterEach(async () => {
    await api?.settleThePendingAnswer();
    api = undefined;
  });

  // Three invented level files in the bundled repository list with their statuses, a locked level
  // refuses to start, and each won level opens the next one, so every level starts. The rule is
  // the unlock chain and a list that waits for no answer of the backend, not the data of a bundled
  // level (issue #639). At the quiescence of the local
  // work of the first list, the request of the backend is still pending and the list is over,
  // so the list waited for no answer; the request that the later calls started stays
  // unanswered from then to the last start.
  it('should_list_and_start_every_bundled_level_and_refuse_the_locked_ones_when_the_backend_keeps_its_answer_pending', async () => {
    const [first, second, ...rest] = LevelFileMother.inventedIds('hexa-fit');
    const last = rest.at(-1)!;
    api = new ListLevelsBackendTestingApi().givenTheLevelFilesWhoseBackendAnswerStaysPending(
      first,
      second,
      ...rest,
    );

    // The first list runs while the request of the backend stays pending. The local work of
    // the call drains to the quiescence of the scheduler, and at that checkpoint the request
    // is still pending and the call is over, so the call waited for no answer (LVL-13, D27).
    await api.whenTheFirstListStarts();
    await api.whenLocalWorkReachesQuiescence();
    api.thenTheFirstListFinishedWithTheBackendPending();
    await api.whenTheFirstBackendRequestIsAnswered();
    api.thenTheRowsBeforeTheLockedLaterLevelsAre({ level: first, status: 'open' });

    // A locked level refuses to start, the first one after the open level and the last one.
    await api.whenAStartOfTheLevelIsAsked(second);
    api.thenTheStartIsRefusedWith('level-locked');
    await api.whenAStartOfTheLevelIsAsked(last);
    api.thenTheStartIsRefusedWith('level-locked');

    // The first level starts. Its won result opens the second level on the list.
    await api.whenAStartOfTheLevelIsAsked(first);
    api.thenTheLevelStarts();
    await api.whenAWonResultOfTheLevelIsSaved(first);
    await api.whenTheLevelsAreListedWhileTheBackendKeepsItsAnswer();
    api.thenTheRowsBeforeTheLockedLaterLevelsAre(
      { level: first, status: 'completed', stars: 1 },
      { level: second, status: 'open' },
    );

    // The last level of the list is still locked.
    await api.whenAStartOfTheLevelIsAsked(last);
    api.thenTheStartIsRefusedWith('level-locked');

    // Each won level opens the next one, so every level starts.
    for (const level of [second, ...rest]) {
      await api.whenAStartOfTheLevelIsAsked(level);
      api.thenTheLevelStarts();
      await api.whenAWonResultOfTheLevelIsSaved(level);
    }

    // Every level of the list is completed now, the later calls ran while the request that
    // they started stayed pending, and the backend never answered it.
    await api.whenTheLevelsAreListedWhileTheBackendKeepsItsAnswer();
    api
      .thenTheRowsOfTheLastListAre(
        ...[first, second, ...rest].map((level) => ({
          level,
          status: 'completed',
          stars: 1,
        })),
      )
      .thenTheBackendHasOneUnansweredRequest();
  });
});
