/** @jest-environment node */
import { LevelFileMother } from '../support/mothers/level-file-mother';
import { LevelStartTestingApi } from '../support/testing-api/game/level-start-testing-api';

// Issue #172 (S3-13 in #151, option D): `StartGameRequest` names the level, and `StartGame`
// asks its `GameFactories` port for the factory of that level. The composition root builds
// one `StartGame` for each game, so one `StartGame` starts every level of its game.
// The tests run the real `LevelGameFactories` of layer 3 over the real `BundledLevelRepository`.
// Each expected start comes from a factory that the Testing API builds from the level file alone.
// Most cases read the bundled level files on purpose: the rule is the start of a bundled level by
// its id, so the load of the bundled copy is part of it (issue #639). A case whose rule is not
// about a bundled level starts invented levels.

// The three invented Fit levels of the hexagon. `fit-02` has another figure than the other two.
const INVENTED = ['fit-01', 'fit-02', 'fit-03'].map(LevelFileMother.invented);

describe('StartGame with a level id', () => {
  // Done when of issue #172. `fit-02` has seven cells, and the radius 2 of `sort-01` gives 19.
  it('should_start_fit_level_2_when_the_request_names_it', async () => {
    const api = await new LevelStartTestingApi().givenAFitGame().whenTheLevelStarts('fit-02');

    api.thenTheStartIsThatOfTheFitLevel(LevelFileMother.fit02()).thenTheStartOffersFreeSpaces(7);
  });

  it('should_start_sort_level_1_when_the_request_names_it', async () => {
    const api = await new LevelStartTestingApi().givenASortGame().whenTheLevelStarts('sort-01');

    api.thenTheStartIsThatOfTheSortLevel(LevelFileMother.sort01()).thenTheStartOffersFreeSpaces(19);
  });

  // The root builds `StartGame` once per game, not once per level.
  it.each([
    ['fit-03', 'fit-02'],
    ['fit-02', 'fit-03'],
  ])(
    'should_start_each_level_and_keep_the_last_one_when_one_start_game_gets_two_level_ids',
    async (first, last) => {
      const api = await new LevelStartTestingApi()
        .givenAFitGame()
        .givenTheRepositoryGivesTheLevels(...INVENTED)
        .givenTheLevelIsStarted(first)
        .whenTheLevelStarts(last);

      api
        .thenTheStartIsThatOfTheFitLevel(LevelFileMother.invented(last))
        .thenTheRunningGameHasTheFreeSpacesOfTheLastStart();
    },
  );

  // Done when of issue #172: a game with no levels starts with no level id.
  it.each([
    () => new LevelStartTestingApi().givenALinesGame(),
    () => new LevelStartTestingApi().givenAMergeGame(),
  ])('should_start_lines_and_merge_when_the_request_names_no_level', async (game) => {
    const api = await game().whenAGameStartsWithNoLevel();

    api.thenTheStartIsANewGameOfTheRegisteredFactory();
  });

  // A start with no level id keeps the behavior of the time before #172:
  // the game starts with the factory that the composition root registered.
  it('should_start_the_registered_factory_when_a_game_with_levels_gets_no_level_id', async () => {
    const api = await new LevelStartTestingApi().givenAFitGame().whenAGameStartsWithNoLevel();

    api.thenTheStartIsThatOfTheFitLevel(LevelFileMother.fit01());
  });

  // The list of the game does not hold the level, and `StartGame` answers `level-not-found` (#706).
  // A failed start keeps the running game (classes.md decision 40).
  it('should_fail_with_level_not_found_when_the_level_id_does_not_exist', async () => {
    const api = await new LevelStartTestingApi()
      .givenAFitGame()
      .givenTheLevelIsStarted('fit-02')
      .whenTheLevelStarts('fit-99');

    api
      .thenItFailsWith('level-not-found')
      .thenTheFailureMessageIs('The game has no level with this id.')
      .thenTheRunningGameIsKept();
  });

  it('should_fail_with_level_not_found_when_a_game_with_no_levels_gets_a_level_id', async () => {
    const api = await new LevelStartTestingApi().givenALinesGame().whenTheLevelStarts('fit-01');

    api
      .thenItFailsWith('level-not-found')
      .thenTheFailureMessageIs('The game has no level with this id.')
      .thenNoGameRuns();
  });
});

// Issue #397: a link can name any level, so `StartGame` checks that the level is open.
// It asks `LevelStatus.ofFigure()` for the levels of its figure with their status, as
// `ListLevels` does (issue #524). A locked level gives
// a `level-locked` failure, and the repository keeps its old game.
describe('StartGame with a locked level', () => {
  // `fit-01` is won, so `fit-01` (completed) and `fit-02` (open) start, and `fit-03` is locked.
  it('should_return_a_level_locked_failure_and_keep_the_running_game_when_the_request_names_a_locked_level', async () => {
    const api = await new LevelStartTestingApi()
      .givenAFitGameWithWonLevels('fit-01')
      .givenTheRepositoryGivesTheLevels(...INVENTED)
      .givenTheLevelIsStarted('fit-01')
      .givenTheLevelIsStarted('fit-02')
      .whenTheLevelStarts('fit-03');

    api
      .thenItFailsWith('level-locked')
      .thenTheFailureMessageIs('The level is locked.')
      .thenTheRunningGameIsKept();
  });

  // A game with no saved progress, or a root with no progress repository, has no won level:
  // only the first level is open (`LevelStatus.ofFigure()` with no progress).
  it.each(['fit-02', 'fit-03'])(
    'should_start_only_the_first_level_when_the_game_has_no_saved_progress',
    async (laterLevel) => {
      const api = await new LevelStartTestingApi()
        .givenAFitGameWithNoSavedProgress()
        .givenTheRepositoryGivesTheLevels(...INVENTED)
        .givenTheLevelIsStarted('fit-01')
        .whenTheLevelStarts(laterLevel);

      api.thenItFailsWith('level-locked').thenTheRunningGameIsKept();
    },
  );

  // The repository gives the levels in no fixed order and with the levels of every figure.
  // The check keeps the levels of its figure and orders them by their files, so the square level
  // does not lock `fit-01`, and `fit-02` follows the won `fit-01`.
  it.each([
    { won: [], open: 'fit-01', locked: 'fit-02' },
    { won: ['fit-01'], open: 'fit-02', locked: 'fit-03' },
  ])(
    'should_order_the_levels_of_its_figure_by_their_files_when_the_repository_gives_another_order',
    async ({ won, open, locked }) => {
      const api = await new LevelStartTestingApi()
        .givenAFitGameWithWonLevels(...won)
        .givenTheRepositoryGivesTheLevels(
          LevelFileMother.invented('fit-03'),
          LevelFileMother.invented('fit-square-01'),
          LevelFileMother.invented('fit-02'),
          LevelFileMother.invented('fit-01'),
        )
        .givenTheLevelIsStarted(open)
        .whenTheLevelStarts(locked);

      api.thenItFailsWith('level-locked');
    },
  );

  // LVL-06 with LVL-01 (#572): a level won with 0 stars is completed (D22), so the level after it
  // is open and starts. The two levels are invented from the format example, not bundled.
  it('should_start_the_next_level_when_the_level_before_it_was_won_with_0_stars', async () => {
    const first = { ...LevelFileMother.fit(), levelId: 'invented-fit-1', order: 1 };
    const next = { ...LevelFileMother.fit(), levelId: 'invented-fit-2', order: 2 };

    const api = await new LevelStartTestingApi()
      .givenAFitGameWithLevelsWonWithStars(['invented-fit-1', 0])
      .givenTheRepositoryGivesTheLevels(first, next)
      .whenTheLevelStarts('invented-fit-2');

    api.thenItSucceeds().thenTheStartIsThatOfTheFitLevel(next);
  });

  // A port that throws during the check gives `start-failed`, as a factory that throws does.
  it('should_return_a_start_failed_failure_when_the_progress_repository_throws_during_the_check', async () => {
    const api = await new LevelStartTestingApi()
      .givenAFitGameWhoseProgressCannotBeRead()
      .whenTheLevelStarts('fit-01');

    api
      .thenItFailsWith('start-failed')
      .thenTheFailureMessageIs('The progress cannot be read.')
      .thenNoGameRuns();
  });

  // A start with no level id reads no level and no progress: Lines, Merge and the first level
  // of a game with levels start as before.
  it('should_read_no_progress_when_the_request_names_no_level', async () => {
    const api = await new LevelStartTestingApi().givenAFitGame().whenAGameStartsWithNoLevel();

    api.thenTheStartIsThatOfTheFitLevel(LevelFileMother.fit01()).thenNoProgressWasRead();
  });
});
