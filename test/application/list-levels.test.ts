/** @jest-environment node */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import type { ListLevelsRequest } from '../../src/application/levels/list-levels';
import { Result } from '../../src/application/result';
import { AchievementCount } from '../../src/domain/achievements/achievement-count';
import { GameProgress } from '../../src/domain/progress/game-progress';
import { LevelId } from '../../src/domain/progress/level-id';
import { GameResult, ProgressRecord } from '../../src/domain/progress/progress-model';
import { Stars } from '../../src/domain/progress/stars';
import { ElapsedTime } from '../../src/domain/shared/elapsed-time';
import { Moves } from '../../src/domain/shared/moves';
import { Score } from '../../src/domain/shared/score';
import { TopologyId } from '../../src/domain/shared/topology-id';
import { GameIdMother } from '../support/mothers/game-id-mother';
import { repoRoot } from '../support/run-tool';
import { ListLevelsTestingApi } from '../support/testing-api/levels/list-levels-testing-api';
import { fitLevelFile, squareFitLevelFile } from '../support/variants/hexa-fit/fit-level-file';

// `ListLevels` lists the levels of a game on the chosen figure with their status and stars
// (issue #168, APP-FR-02, S3-12 and S3-08 in #151). The tests run the real
// `BundledLevelRepository` and the real `LocalProgressRepository` over the in-memory
// `KeyValueStore`. A level is won when `SaveProgress` saves its result.
// By default they read the bundled level files on purpose: the rule of #168 and #354 is the list
// of the levels that the app bundles for each game and figure (APP-FR-05, APP-FR-16). A case that
// needs other levels gives its own files with `givenOnlyTheLevelFiles()` (issue #639).

const FIT = GameIdMother.fit();
const SORT = GameIdMother.sort();
const LINES = GameIdMother.lines();
const onHex: ListLevelsRequest = { gameId: FIT, figure: TopologyId.hex };

// The result of one play of the bundled Fit level `fit-01`.
const fitPlay = (moves: number, ms: number) =>
  GameResult.of({
    gameId: FIT,
    score: Score.of(0),
    moves: Moves.of(moves),
    levelId: LevelId.of('fit-01'),
    elapsedMs: ElapsedTime.ofMs(ms),
  });

const progressWithResults = (...records: [string, number][]) => {
  const progress = GameProgress.start(FIT);
  records.forEach(([levelId, stars]) =>
    progress.recordLevel(
      ProgressRecord.of({
        gameId: FIT,
        score: Score.of(0),
        levelId: LevelId.of(levelId),
        stars: Stars.of(stars),
      }),
    ),
  );
  return progress;
};

describe('ListLevels', () => {
  // Done when of issue #168: level N+1 opens when level N is won (S3-12).
  // Four moves in 30 s win the three stars of `fit-01`.
  it('should_open_level_2_and_lock_level_3_when_fit_level_1_is_won', async () => {
    const api = new ListLevelsTestingApi().givenTheFirstFitLevelWasWon(fitPlay(4, 30_000));

    await api.whenTheLevelsAreListed(onHex);

    api
      .thenTheRowsBeforeTheLockedLaterLevelsAre(
        { level: 'fit-01', status: 'completed', stars: 3 },
        { level: 'fit-02', status: 'open' },
      )
      .thenTheFirstLaterLevelIs('fit-03');
  });

  it('should_save_a_fit_level_result_when_the_level_is_won', async () => {
    const api = new ListLevelsTestingApi();

    await api.whenAPlayOfTheFirstFitLevelIsSaved(fitPlay(4, 30_000));

    api.thenTheSaveSucceeds(Result.success({ newRecord: true }));
  });

  // Done when of issue #168: thirteen moves pass every move limit of `fit-01`, so the play
  // wins zero stars (D22). The level is still won, so the next level opens.
  it('should_open_the_next_level_when_a_level_is_won_with_zero_stars', async () => {
    const api = new ListLevelsTestingApi().givenTheFirstFitLevelWasWon(fitPlay(13, 1000));

    await api.whenTheLevelsAreListed(onHex);

    api.thenTheRowsBeforeTheLockedLaterLevelsAre(
      { level: 'fit-01', status: 'completed', stars: 0 },
      { level: 'fit-02', status: 'open' },
    );
  });

  // LEA-05 (#576): `ListLevels` decides which level offers its leaderboard (APP-FR-14, #47).
  // Only the completed level offers it. The open level and the locked levels do not.
  it('should_offer_the_leaderboard_only_for_the_completed_levels_when_the_levels_are_listed', async () => {
    const api = new ListLevelsTestingApi().givenTheFirstFitLevelWasWon(fitPlay(4, 30_000));

    await api.whenTheLevelsAreListed(onHex);

    api.thenTheLeaderboardOffersBeforeTheLaterLevelsAre(['fit-01', true], ['fit-02', false]);
  });

  // LEA-05 (#576): a level won with zero stars is completed (D22), so it offers its leaderboard.
  // Thirteen moves pass every move limit of `fit-01`.
  it('should_offer_the_leaderboard_when_a_level_was_completed_with_0_stars', async () => {
    const api = new ListLevelsTestingApi().givenTheFirstFitLevelWasWon(fitPlay(13, 1000));

    await api.whenTheLevelsAreListed(onHex);

    api
      .thenTheRowsContain({ level: 'fit-01', status: 'completed', stars: 0 })
      .thenTheLeaderboardOffersContain(['fit-01', true]);
  });

  // Done when of issue #168: Fit lists only the levels of the chosen figure (S3-08).
  // The square level has order 2. It is the first level of the square figure, so it is open.
  it('should_list_only_the_hex_level_when_hex_and_square_level_files_exist', async () => {
    const api = new ListLevelsTestingApi().givenOnlyTheLevelFiles(
      fitLevelFile(),
      squareFitLevelFile(),
    );

    await api.whenTheLevelsAreListed(onHex);
    api.thenTheRowsAre({ level: 'fit-01', status: 'open' });
  });

  it('should_list_only_the_square_level_when_hex_and_square_level_files_exist', async () => {
    const api = new ListLevelsTestingApi().givenOnlyTheLevelFiles(
      fitLevelFile(),
      squareFitLevelFile(),
    );

    await api.whenTheLevelsAreListed({ gameId: FIT, figure: TopologyId.square });
    api.thenTheRowsAre({ level: 'fit-square-01', status: 'open' });
  });

  // The open point of S3-08: the list of a figure with no level is empty, and it is no failure.
  // Since #354 every figure has bundled Fit levels, so the repository holds only a hex level.
  it('should_give_an_empty_list_when_fit_has_no_level_on_the_chosen_figure', async () => {
    const none = AchievementCount.of(0);
    const api = new ListLevelsTestingApi().givenOnlyTheLevelFiles(fitLevelFile());

    await api.whenTheLevelsAreListed({ gameId: FIT, figure: TopologyId.triangle });

    api.thenTheAnswersAre(
      Result.success({ levels: [], unavailable: [], stars: Stars.of(0), completed: none }),
    );
  });

  it('should_give_an_empty_list_when_lines_has_no_levels', async () => {
    const none = AchievementCount.of(0);
    const api = new ListLevelsTestingApi().givenOnlyTheLevelFiles(fitLevelFile());

    await api.whenTheLevelsAreListed({ gameId: LINES, figure: TopologyId.hex });

    api.thenTheAnswersAre(
      Result.success({ levels: [], unavailable: [], stars: Stars.of(0), completed: none }),
    );
  });

  // Done when of issue #354: with the square or the triangle chosen, Fit and Sort list
  // their bundled levels of that figure, in order. The first level is open,
  // and the others are locked.
  it.each([
    [FIT, TopologyId.square, 'fit-square'],
    [SORT, TopologyId.square, 'sort-square'],
    [FIT, TopologyId.triangle, 'fit-triangle'],
    [SORT, TopologyId.triangle, 'sort-triangle'],
  ])(
    'should_list_the_bundled_levels_when_one_game_and_figure_are_chosen',
    async (gameId, figure, prefix) => {
      const api = await new ListLevelsTestingApi().whenTheLevelsAreListed({ gameId, figure });

      api.thenTheRowsAre(
        { level: `${prefix}-01`, status: 'open' },
        { level: `${prefix}-02`, status: 'locked' },
        { level: `${prefix}-03`, status: 'locked' },
      );
    },
  );

  it('should_open_only_the_first_level_when_the_game_has_no_saved_progress', async () => {
    const api = await new ListLevelsTestingApi().whenTheLevelsAreListed(onHex);

    api.thenTheRowsBeforeTheLockedLaterLevelsAre(
      { level: 'fit-01', status: 'open' },
      { level: 'fit-02', status: 'locked' },
    );
  });

  // The `order` of each file places the level, not the order of the repository.
  // Level 2 is won and level 1 is not: level 1 stays open, and level 3 opens after level 2.
  it('should_list_the_levels_in_their_order_when_the_repository_gives_them_in_another_order', async () => {
    const level = (id: string, order: number) => ({ ...fitLevelFile(), levelId: id, order });
    const saved = GameProgress.start(FIT);
    saved.recordLevel(
      ProgressRecord.of({
        gameId: FIT,
        score: Score.of(0),
        levelId: LevelId.of('fit-02'),
        stars: Stars.of(1),
      }),
    );

    const api = await new ListLevelsTestingApi()
      .givenOnlyTheLevelFiles(level('fit-03', 3), level('fit-01', 1), level('fit-02', 2))
      .givenTheSavedProgress(saved)
      .whenTheLevelsAreListed(onHex);

    api.thenTheRowsAre(
      { level: 'fit-01', status: 'open' },
      { level: 'fit-02', status: 'completed', stars: 1 },
      { level: 'fit-03', status: 'open' },
    );
  });

  // LVL-05 (#572): the `order` of each file places the level. Two levels of one order keep the
  // order of the repository, because the sort is stable. The levels are invented, not bundled.
  it('should_keep_the_repository_order_when_two_levels_have_the_same_order', async () => {
    const level = (id: string, order: number) => ({ ...fitLevelFile(), levelId: id, order });

    const api = await new ListLevelsTestingApi()
      .givenOnlyTheLevelFiles(level('fit-later', 2), level('fit-tie-b', 1), level('fit-tie-a', 1))
      .whenTheLevelsAreListed(onHex);

    api.thenTheRowsAre(
      { level: 'fit-tie-b', status: 'open' },
      { level: 'fit-tie-a', status: 'locked' },
      { level: 'fit-later', status: 'locked' },
    );
  });

  // Issue #679: the list gives the stars that the levels of the chosen figure keep, as one sum, so
  // the map shows the stars of each world and their total with no rule of its own. A level of
  // another figure keeps its stars, but they count on its own figure only.
  it('should_give_the_sum_of_the_kept_stars_of_the_hex_figure_when_levels_of_two_figures_are_won', async () => {
    const saved = progressWithResults(['fit-01', 2], ['fit-02', 3], ['fit-square-01', 1]);
    const api = await new ListLevelsTestingApi()
      .givenOnlyTheLevelFiles(
        fitLevelFile(),
        { ...fitLevelFile(), levelId: 'fit-02', order: 2 },
        squareFitLevelFile(),
      )
      .givenTheSavedProgress(saved)
      .whenTheLevelsAreListed(onHex);

    api.thenTheStarSumsAre(5);
  });

  it('should_give_the_sum_of_the_kept_stars_of_the_square_figure_when_levels_of_two_figures_are_won', async () => {
    const saved = progressWithResults(['fit-01', 2], ['fit-02', 3], ['fit-square-01', 1]);
    const api = await new ListLevelsTestingApi()
      .givenOnlyTheLevelFiles(
        fitLevelFile(),
        { ...fitLevelFile(), levelId: 'fit-02', order: 2 },
        squareFitLevelFile(),
      )
      .givenTheSavedProgress(saved)
      .whenTheLevelsAreListed({ gameId: FIT, figure: TopologyId.square });

    api.thenTheStarSumsAre(1);
  });

  it('should_give_no_kept_stars_of_the_triangle_figure_when_only_other_figures_are_won', async () => {
    const saved = progressWithResults(['fit-01', 2], ['fit-02', 3], ['fit-square-01', 1]);
    const api = await new ListLevelsTestingApi()
      .givenOnlyTheLevelFiles(
        fitLevelFile(),
        { ...fitLevelFile(), levelId: 'fit-02', order: 2 },
        squareFitLevelFile(),
      )
      .givenTheSavedProgress(saved)
      .whenTheLevelsAreListed({ gameId: FIT, figure: TopologyId.triangle });

    api.thenTheStarSumsAre(0);
  });

  // Issue #679: the list gives the count of the completed levels of the chosen figure, so the
  // ribbon «Niveles N / M» of the map counts no level of its own. A level won with zero stars is
  // completed (D22), and a won level of another figure counts on its own figure only.
  it('should_count_the_completed_hex_levels_when_levels_of_two_figures_are_won', async () => {
    const saved = progressWithResults(['fit-01', 0], ['fit-02', 3], ['fit-square-01', 1]);
    const api = await new ListLevelsTestingApi()
      .givenOnlyTheLevelFiles(
        fitLevelFile(),
        { ...fitLevelFile(), levelId: 'fit-02', order: 2 },
        { ...fitLevelFile(), levelId: 'fit-03', order: 3 },
        squareFitLevelFile(),
      )
      .givenTheSavedProgress(saved)
      .whenTheLevelsAreListed(onHex);

    api.thenTheCompletedCountsAre(2);
  });

  it('should_count_the_completed_square_levels_when_levels_of_two_figures_are_won', async () => {
    const saved = progressWithResults(['fit-01', 0], ['fit-02', 3], ['fit-square-01', 1]);
    const api = await new ListLevelsTestingApi()
      .givenOnlyTheLevelFiles(
        fitLevelFile(),
        { ...fitLevelFile(), levelId: 'fit-02', order: 2 },
        { ...fitLevelFile(), levelId: 'fit-03', order: 3 },
        squareFitLevelFile(),
      )
      .givenTheSavedProgress(saved)
      .whenTheLevelsAreListed({ gameId: FIT, figure: TopologyId.square });

    api.thenTheCompletedCountsAre(1);
  });

  it('should_count_no_completed_triangle_levels_when_only_other_figures_are_won', async () => {
    const saved = progressWithResults(['fit-01', 0], ['fit-02', 3], ['fit-square-01', 1]);
    const api = await new ListLevelsTestingApi()
      .givenOnlyTheLevelFiles(
        fitLevelFile(),
        { ...fitLevelFile(), levelId: 'fit-02', order: 2 },
        { ...fitLevelFile(), levelId: 'fit-03', order: 3 },
        squareFitLevelFile(),
      )
      .givenTheSavedProgress(saved)
      .whenTheLevelsAreListed({ gameId: FIT, figure: TopologyId.triangle });

    api.thenTheCompletedCountsAre(0);
  });

  // Issue #307: the list gives each level of the game that the repository names as unavailable,
  // apart from the levels. Such a level has no figure and no order, so it stays out of the chain
  // of open levels, and every figure of the game names it. Another game names none of them.
  it('should_list_the_unavailable_level_for_the_hex_figure_when_the_repository_names_it', async () => {
    const api = new ListLevelsTestingApi()
      .givenOnlyTheLevelFiles(fitLevelFile())
      .givenTheUnavailableLevels(FIT, LevelId.of('fit-16'));

    await api.whenTheLevelsAreListed(onHex);
    api.thenTheRowsAndTheUnavailableLevelsAre([{ level: 'fit-01', status: 'open' }], ['fit-16']);
  });

  it('should_list_the_unavailable_level_for_an_empty_fit_figure_when_the_repository_names_it', async () => {
    const api = new ListLevelsTestingApi()
      .givenOnlyTheLevelFiles(fitLevelFile())
      .givenTheUnavailableLevels(FIT, LevelId.of('fit-16'));

    await api.whenTheLevelsAreListed({ gameId: FIT, figure: TopologyId.triangle });

    api.thenTheRowsAndTheUnavailableLevelsAre([], ['fit-16']);
  });

  it('should_not_list_another_games_unavailable_level_when_the_other_game_is_queried', async () => {
    const api = new ListLevelsTestingApi()
      .givenOnlyTheLevelFiles(fitLevelFile())
      .givenTheUnavailableLevels(FIT, LevelId.of('fit-16'));

    await api.whenTheLevelsAreListed({ gameId: LINES, figure: TopologyId.hex });

    api.thenTheRowsAndTheUnavailableLevelsAre([], []);
  });

  // No exception leaves `execute()` (classes.md decision 28).
  it('should_fail_with_list_failed_when_the_level_store_throws', async () => {
    const error = new Error('The store is gone.');
    const noLevelStore = new ListLevelsTestingApi().givenALevelStoreThatThrows(error);

    await noLevelStore.whenTheLevelsAreListed(onHex);

    noLevelStore.thenItFailsWithTheDetails(['list-failed', 'The store is gone.', error]);
  });

  it('should_fail_with_list_failed_when_the_progress_store_throws', async () => {
    const error = new Error('The store is gone.');
    const noProgressStore = new ListLevelsTestingApi().givenAProgressStoreThatThrows(error);

    await noProgressStore.whenTheLevelsAreListed(onHex);

    noProgressStore.thenItFailsWithTheDetails(['list-failed', 'The store is gone.', error]);
  });

  // Issue #581: `BundledLevelRepository` imports each level file by hand. Every file of the level
  // folders is a level that `ListLevels` lists for its game on its figure.
  it.each([
    ['hexa-fit', 'fit', FIT, 'hex', TopologyId.hex],
    ['hexa-fit', 'fit', FIT, 'square', TopologyId.square],
    ['hexa-fit', 'fit', FIT, 'triangle', TopologyId.triangle],
    ['hexa-sort', 'sort', SORT, 'hex', TopologyId.hex],
    ['hexa-sort', 'sort', SORT, 'square', TopologyId.square],
    ['hexa-sort', 'sort', SORT, 'triangle', TopologyId.triangle],
  ] as const)(
    'should_list_every_level_file_when_one_game_and_figure_are_queried',
    async (game, folder, gameId, topology, figure) => {
      const directory = path.join(repoRoot, 'src/adapters/levels', folder);
      const files = readdirSync(directory)
        .filter((name) => name.endsWith('.json'))
        .map((name) => {
          const level = JSON.parse(readFileSync(path.join(directory, name), 'utf8')) as {
            gameId: string;
            topology: string;
            levelId: string;
          };
          return level;
        });
      expect(files.every((level) => level.gameId === game)).toBe(true);
      expect(files.every((level) => ['hex', 'square', 'triangle'].includes(level.topology))).toBe(
        true,
      );
      const expected = files
        .filter((level) => level.topology === topology)
        .map((level) => `${level.gameId} ${level.topology} ${level.levelId}`);
      const api = await new ListLevelsTestingApi().whenTheLevelsAreListed({ gameId, figure });

      api.thenTheListedLevelsAre([`${game} ${topology}`], expected);
    },
  );
});
