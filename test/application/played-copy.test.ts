/** @jest-environment node */
import { LevelFileMother } from '../support/mothers/level-file-mother';
import { PlayedCopyTestingApi } from '../support/testing-api/game/played-copy-testing-api';

// Issue #523, rule STA-06: the stars of a level are counted with the copy of the level that the
// player played. `StartGame` reads the level once and keeps its copy with the running game, and
// `SaveProgress` counts the stars with that copy. The levels are invented files of
// `LevelFileMother`, so no case reads a bundled level (issue #639).

// The cells of the figures of the invented `fit-01` and `fit-02`.
const FIT_01_SPACES = 6;
const FIT_02_SPACES = 7;

// A play of `fit-01` that the first copy gives 3 stars and the stricter newer copy gives none.
const PLAY = { levelId: 'fit-01', moves: 4, elapsedMs: 20_000 };

describe('the played copy of a level', () => {
  it('should_count_the_stars_with_the_played_copy_when_a_newer_copy_arrives_before_the_save', async () => {
    const api = new PlayedCopyTestingApi()
      .givenTheLevelIsStarted('fit-01')
      .givenANewerCopyArrives(LevelFileMother.newerInventedFit01WithStricterStars());

    await api.whenTheWonPlayIsSaved(PLAY);

    api.thenItSucceeds().thenTheStoredStarsAre(3).thenTheSaveReadNoLevel();
  });

  it('should_count_the_stars_with_the_played_copy_when_the_level_starts_again_during_the_save', async () => {
    const api = new PlayedCopyTestingApi()
      .givenTheLevelIsStarted('fit-01')
      .givenANewerCopyArrives(LevelFileMother.newerInventedFit01WithStricterStars());

    await api.whenTheWonPlayIsSavedWhileTheLevelStartsAgain(PLAY);

    api
      .thenItSucceeds()
      .thenTheStoredStarsAre(3)
      .thenTheRunningGameKeepsTheDefinitionOf(
        LevelFileMother.newerInventedFit01WithStricterStars(),
      );
  });

  it('should_build_the_game_from_the_newer_copy_when_the_level_starts_again', async () => {
    const api = new PlayedCopyTestingApi()
      .givenTheLevelIsStarted('fit-01')
      .givenANewerCopyArrives(LevelFileMother.newerFit01WithAnotherFigure());

    await api.whenTheLevelStarts('fit-01');

    api
      .thenTheStartedLevelHasFreeSpaces(FIT_02_SPACES)
      .thenTheRunningGameKeepsTheDefinitionOf(LevelFileMother.newerFit01WithAnotherFigure());
  });

  // The lock check reads the levels, and the newer copy arrives right after that read.
  it('should_check_the_lock_and_build_the_game_with_one_copy_when_a_newer_copy_arrives_during_the_start', async () => {
    const api = new PlayedCopyTestingApi().givenANewerCopyArrivesAfterTheNextRead(
      LevelFileMother.newerFit01WithAnotherFigure(),
    );

    await api.whenTheLevelStarts('fit-01');

    api.thenItSucceeds().thenTheStartedLevelHasFreeSpaces(FIT_01_SPACES).thenTheLevelsWereRead(1);
  });

  // #531 builds the board again from the kept definition.
  it('should_keep_the_definition_of_the_played_copy_with_the_running_game_when_a_newer_copy_arrives', async () => {
    const api = new PlayedCopyTestingApi()
      .givenTheLevelIsStarted('fit-01')
      .givenANewerCopyArrives(LevelFileMother.newerInventedFit01WithStricterStars());

    await api.whenTheWonPlayIsSaved(PLAY);

    api.thenTheRunningGameKeepsTheDefinitionOf(LevelFileMother.fit());
  });

  // #525: two definitions are equal when their data is equal. The order of the keys of the
  // section does not count.
  it('should_keep_a_definition_equal_to_the_file_when_the_keys_of_its_section_come_in_another_order', async () => {
    const api = await new PlayedCopyTestingApi().whenTheLevelStarts('fit-01');

    api
      .thenItSucceeds()
      .thenTheRunningGameKeepsTheDefinitionOf(LevelFileMother.fit01WithReorderedKeys());
  });

  it('should_keep_a_definition_that_differs_from_the_file_when_one_value_of_its_section_differs', async () => {
    const api = await new PlayedCopyTestingApi().whenTheLevelStarts('fit-01');

    api.thenTheRunningGameKeepsADefinitionThatDiffersFrom(
      LevelFileMother.fit01WithAnotherStarLimit(),
    );
  });

  // A result of another level never takes the star limits of the running game.
  it('should_fail_the_save_and_store_nothing_when_the_running_game_plays_another_level', async () => {
    const api = new PlayedCopyTestingApi().givenTheLevelIsStarted('fit-02');

    await api.whenTheWonPlayIsSaved(PLAY);

    api.thenItFailsWith('save-failed').thenTheStoredStarsAre(undefined);
  });

  it('should_fail_the_save_and_store_nothing_when_no_game_runs', async () => {
    const api = await new PlayedCopyTestingApi().whenTheWonPlayIsSaved(PLAY);

    api.thenItFailsWith('save-failed').thenTheStoredStarsAre(undefined);
  });
});
