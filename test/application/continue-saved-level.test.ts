/** @jest-environment node */
import { Outcome } from '../../src/domain/engine/events/outcome';
import { TopologyId } from '../../src/domain/shared/topology-id';
import { GameIdMother } from '../support/mothers/game-id-mother';
import { LevelFileMother } from '../support/mothers/level-file-mother';
import type { RecordData } from '../support/testing-api/saved-game/continue-saved-game-testing-api';
import { SavedLevelTestingApi } from '../support/testing-api/saved-game/saved-level-testing-api';

// Issue #531 (SAV-12 to SAV-14): a saved game of a Fit or Sort level keeps the copy of the level
// that the player played and its time. The tests run the use cases of a real composition root
// over the real repositories. A restart builds a new root over the same stores. The backend gives
// invented copies of the levels that the cases play, so no case plays a bundled file (#639).

afterEach(() => jest.restoreAllMocks());

const fit = () => new SavedLevelTestingApi();
const sort = () => new SavedLevelTestingApi(GameIdMother.sort());

const FIT_LEVELS = [
  [TopologyId.hex, 'fit-01'],
  [TopologyId.square, 'fit-square-01'],
  [TopologyId.triangle, 'fit-triangle-01'],
] as const;

// No bundled Sort level uses a seed (#553), so the hexagon plays a seeded level of the backend.
// A level that only the backend has comes after the bundled Sort levels of the hexagon, so a case
// of `sort-90` reads their ids and wins each of them first (S3-12, issue #639).
const SORT_LEVELS = [
  [TopologyId.hex, 'sort-90', 3],
  [TopologyId.square, 'sort-square-01', 1],
  [TopologyId.triangle, 'sort-triangle-01', 1],
] as const;

const SEEDED = LevelFileMother.seededSort('sort-90');

describe('ContinueSavedGame continues a saved level (SAV-09)', () => {
  it.each(FIT_LEVELS)(
    'should_answer_the_same_state_when_a_fit_or_sort_level_is_continued_after_a_restart',
    async (figure, levelId) => {
      const api = new SavedLevelTestingApi(GameIdMother.fit(), figure);
      await api.whenTheLevelStarts(levelId);
      await api.whenEveryKindOfFitMoveIsPlayed();
      api.thenTheRecordHoldsEachKindOfFitMove().thenTheSavedLevelIs(levelId);
      await api.whenTheGameIsNotedAndPlayedAhead(3);

      await api.whenTheAppRestarts();
      await api.whenTheSavedGameOfTheLevelIsLookedFor(levelId);
      api.thenASavedGameIsFound(true);
      await api.whenTheSavedGameIsContinued();

      api.thenItSucceeds().thenTheGameIsAsNoted();
      await api.whenTheMovesPlayedAheadArePlayed();
      api.thenTheMovesAnswerAsTheyDidWithNoRestart();
    },
  );

  it.each(SORT_LEVELS)(
    'should_answer_the_same_state_when_a_fit_or_sort_level_is_continued_after_a_restart',
    async (figure, levelId, ahead) => {
      const api = new SavedLevelTestingApi(GameIdMother.sort(), figure)
        .givenTheBundledSortLevelsAreWon()
        .givenTheBackendLevels(SEEDED);
      await api.whenTheLevelStarts(levelId);
      await api.whenAMoveIsPlayed();
      await api.whenAMoveIsPlayed();
      await api.whenTheGameIsNotedAndPlayedAhead(ahead);

      await api.whenTheAppRestarts();
      await api.whenTheSavedGameOfTheLevelIsLookedFor(levelId);
      api.thenASavedGameIsFound(true);
      await api.whenTheSavedGameIsContinued();

      api.thenItSucceeds().thenTheGameIsAsNoted();
      await api.whenTheMovesPlayedAheadArePlayed();
      api.thenTheMovesAnswerAsTheyDidWithNoRestart();
    },
  );

  it('should_match_a_game_that_never_stopped_when_a_continued_fit_level_undoes_twice_and_redoes_once', async () => {
    const api = fit();
    await api.whenTheLevelStarts('fit-01');
    await api.whenEveryKindOfFitMoveIsPlayed();
    await api.whenTheHistoryRunsWithNoStop();

    await api.whenTheAppRestarts();
    await api.whenTheSavedGameIsContinued();
    await api.whenTheHistoryRunsAgain();

    api.thenTheContinuedHistoryMatches();
  });

  it('should_continue_a_level_when_the_progress_no_longer_opens_it', async () => {
    const api = fit()
      .givenTheWonLevels('fit-01')
      .givenASavedLevelWhoseProgressNoLongerOpensIt('fit-02');
    await api.whenTheSavedGameIsContinued();

    api.thenItSucceeds().thenTheBoardHasSpaces(7);
  });

  it('should_keep_the_achievement_counters_when_a_sort_level_with_cleared_stacks_is_continued', async () => {
    const level = LevelFileMother.fixedSort({
      levelId: 'sort-90',
      goals: 2,
      stacks: [Array<string>(10).fill('red'), ['green'], ['blue'], ['green']],
    });
    const api = sort().givenTheBundledSortLevelsAreWon().givenTheBackendLevels(level);
    await api.whenTheLevelStarts('sort-90');
    await api.whenAMoveCountsForAnAchievement();

    await api.whenTheAppRestarts();
    await api.whenTheSavedGameIsContinued();
    await api.whenAMoveIsPlayed();
    await api.whenTheResultSyncSettles();

    api.thenItSucceeds().thenNoAchievementCounterIsWrittenAgain();
  });
});

const NEWER = LevelFileMother.fixedSort({
  levelId: 'sort-01',
  order: 1,
  version: 3,
  stacks: [['red'], ['green'], ['blue'], ['red']],
});
const NEWEST = LevelFileMother.fixedSort({
  levelId: 'sort-01',
  order: 1,
  version: 4,
  radius: 1,
  stacks: [['blue'], ['green'], ['red'], ['blue']],
});
const BACKEND_ONLY = LevelFileMother.fixedSort({
  levelId: 'sort-90',
  stacks: [['red'], ['green'], ['blue'], ['red']],
});

describe('ContinueSavedGame plays the saved copy of the level (SAV-12)', () => {
  it('should_play_the_saved_copy_when_a_newer_copy_arrives', async () => {
    const api = sort().givenTheBackendLevels(NEWER);
    await api.whenTheLevelStarts('sort-01');
    await api.whenAMoveIsPlayed();
    await api.whenTheGameIsNotedAndPlayedAhead(1);

    await api.givenTheBackendLevels(NEWEST).whenTheSavedGameIsContinued();

    api.thenItSucceeds().thenTheGameIsAsNoted();
  });

  it('should_start_the_newer_backend_copy_when_the_level_is_started', async () => {
    const api = sort().givenTheSavedLevelContinuedAfterBackendLevelsChanged(
      'sort-01',
      NEWER,
      NEWEST,
    );

    await api.whenTheLevelStarts('sort-01');

    // The region of the radius 1 has 7 cells, and the saved copy has 19.
    api.thenItSucceeds().thenTheFreeSpacesShownAre(7);
  });

  it('should_continue_the_saved_copy_when_the_level_is_gone', async () => {
    const gone = sort().givenTheBundledSortLevelsAreWon().givenTheBackendLevels(BACKEND_ONLY);
    await gone.whenTheLevelStarts('sort-90');
    await gone.whenAMoveIsPlayed();
    await gone.whenTheGameIsNotedAndPlayedAhead(1);

    await gone.givenTheBackendLevels().whenTheSavedGameIsContinued();

    gone.thenItSucceeds().thenTheGameIsAsNoted();
    await gone.whenTheMovesPlayedAheadArePlayed();
    gone.thenTheMovesAnswerAsTheyDidWithNoRestart();
  });

  it('should_refuse_to_start_a_missing_backend_level_when_the_backend_no_longer_lists_it', async () => {
    const gone = sort()
      .givenTheBundledSortLevelsAreWon()
      .givenTheSavedLevelContinuedAfterBackendLevelsChanged('sort-90', BACKEND_ONLY);

    await gone.whenTheLevelStarts('sort-90');

    gone.thenItFailsWith('level-not-found');
  });
});

const brokenCopy = (record: RecordData) =>
  JSON.stringify({ ...record, level: { ...record.level, section: {} } });
const noTime = (record: RecordData) => JSON.stringify({ ...record, elapsedMs: undefined });
const badTime = (record: RecordData) => JSON.stringify({ ...record, elapsedMs: -1 });
const noOrder = (record: RecordData) =>
  JSON.stringify({ ...record, level: { ...record.level, order: 'first' } });

describe('a saved level that cannot be continued (SAV-11)', () => {
  it.each([
    ['a copy that the builder refuses', brokenCopy],
    ['no time', noTime],
    ['a negative time', badTime],
    ['a copy with a part of the wrong type', noOrder],
  ])('should_fail_the_continue_when_the_saved_level_holds_a_bad_part', async (_part, alter) => {
    const api = fit().givenALevelInProgress('fit-01');
    await api.whenTheRecordIsAltered(alter);

    await api.whenTheAppRestarts();
    await api.whenTheSavedGameIsContinued();

    api.thenItFailsWith('load-failed').thenTheLogKeepsTheFailureOf('ContinueSavedGame');
  });

  it('should_start_the_opened_level_anew_and_drop_the_record_when_the_screen_cannot_continue_it', async () => {
    const api = fit().givenTheWonLevels('fit-01').givenALevelInProgress('fit-02');
    await api.whenTheRecordIsAltered(brokenCopy);
    await api.whenTheAppRestarts();

    await api.whenTheScreenOfTheLevelOpens('fit-02');
    await api.whenThePlayerContinuesOnTheScreen();

    // `fit-02` has 7 cells, and the level of a start with no level id has 3.
    api.thenTheScreenShowsSpaces(7).thenTheScreenShowsNoError().thenNoRecordIsSaved();
  });
});

describe('KeepSavedGame keeps the time of a level (SAV-13)', () => {
  it('should_not_count_the_time_away_when_a_level_is_continued_after_an_hour', async () => {
    const api = fit();
    await api.whenTheLevelStarts('fit-01');
    await api.whenTheWitnessMoveIsPlayed(0);
    await api.whenTimePasses(10_000);
    await api.whenTheGameIsKept();
    api.thenItSucceeds().thenTheSavedTimeIs(10_000);

    await api.whenTheAppRestarts();
    await api.whenTimePasses(3_600_000);
    await api.whenTheSavedGameIsContinued();
    api.thenTheTimeShownIs(10_000);
    await api.whenTimePasses(5_000);
    await api.whenTheWitnessMoveIsPlayed(1);
    await api.whenTheWitnessMoveIsPlayed(2);
    api.thenTheOutcomeShownIs(Outcome.victory).thenTheTimeShownIs(15_000);
    await api.whenTheResultOfTheGameIsShown();

    await api.thenTheStoredResultOfTheLevelIs('fit-01', 3, 15_000);
  });

  it('should_go_on_from_the_saved_time_when_the_replay_of_a_level_takes_long', async () => {
    const api = fit();
    await api.whenTheLevelStarts('fit-01');
    await api.whenTheWitnessMoveIsPlayed(0);
    await api.whenTimePasses(10_000);
    await api.whenTheGameIsKept();

    await api.whenTheAppRestarts();
    await api.whenTheDeviceTurnsSlow(60_000);
    await api.whenTheSavedGameIsContinued();

    // One reading of the clock lies between the saved time and the answer.
    api.thenTheTimeShownIs(70_000);
  });

  it('should_write_nothing_when_the_level_has_no_accepted_action', async () => {
    const api = fit().givenTheWonLevels('fit-01').givenALevelInProgress('fit-01');
    await api.whenTheRecordIsNoted();
    await api.whenTheLevelStarts('fit-02');
    await api.whenTimePasses(1_000);

    await api.whenTheGameIsKept();

    api.thenItSucceeds().thenTheRecordIsAsNoted();
  });

  it('should_not_count_the_time_away_when_a_screen_closes_before_the_player_answers', async () => {
    const api = fit();
    await api.whenTheScreenOfTheLevelOpens('fit-01');
    await api.whenTheWitnessMoveIsPlayed(0);
    await api.whenTimePasses(10_000);
    await api.whenTheScreenCloses();
    api.thenTheSavedTimeIs(10_000);
    await api.whenTimePasses(3_600_000);

    await api.whenTheScreenOfTheLevelOpens('fit-01');
    api.thenTheScreenAsksToContinue(true);
    await api.whenTheScreenCloses();

    api.thenTheSavedTimeIs(10_000);
  });

  it('should_write_nothing_when_the_level_has_ended', async () => {
    const api = fit();
    await api.whenTheLevelStarts('fit-01');
    await api.whenTheWitnessMoveIsPlayed(0);
    await api.whenTheWitnessMoveIsPlayed(1);
    await api.whenTheRecordIsNoted();
    await api.whenTheWitnessMoveIsPlayed(2);
    await api.whenTimePasses(1_000);

    await api.whenTheGameIsKept();

    api.thenItSucceeds().thenTheRecordIsAsNoted();
  });

  it('should_answer_a_save_failure_when_the_store_refuses_the_write_of_a_left_level', async () => {
    const api = fit()
      .givenALevelInProgress('fit-01')
      .givenTheStoreRefusesTheWritesOf('saved-game:');

    await api.whenTheGameIsKept();

    api.thenItSucceeds().thenTheLastLogEntryOfCarriesTheSaveFailure('KeepSavedGame');
  });
});

describe('one saved level for each owner, game and figure (SAV-14)', () => {
  it('should_keep_the_saved_game_when_the_player_only_looks_at_another_level', async () => {
    const api = fit().givenTheWonLevels('fit-01').givenALevelInProgress('fit-01');
    await api.whenTheRecordIsNoted();
    await api.whenTheAppRestarts();

    await api.whenTheSavedGameOfTheLevelIsLookedFor('fit-02');

    api.thenASavedGameIsFound(false).thenTheRecordIsAsNoted();
    await api.whenTheSavedGameOfTheLevelIsLookedFor('fit-01');
    api.thenASavedGameIsFound(true).thenTheRecordIsAsNoted();
  });

  it('should_ask_only_for_the_saved_level_when_the_screen_of_a_level_opens', async () => {
    const api = fit().givenTheWonLevels('fit-01').givenALevelInProgress('fit-01');
    await api.whenTheRecordIsNoted();
    await api.whenTheAppRestarts();

    await api.whenTheScreenOfTheLevelOpens('fit-02');

    api.thenTheScreenAsksToContinue(false).thenTheScreenShowsSpaces(7).thenTheRecordIsAsNoted();
    await api.whenTheScreenOfTheLevelOpens('fit-01');
    api.thenTheScreenAsksToContinue(true).thenTheRecordIsAsNoted();
  });

  it('should_replace_the_saved_game_when_another_level_gets_its_first_move', async () => {
    const api = fit().givenTheWonLevels('fit-01').givenALevelInProgress('fit-01');
    await api.whenTheRecordIsNoted();
    await api.whenTheLevelStarts('fit-02');
    api.thenTheRecordIsAsNoted();

    await api.whenAMoveIsPlayed();

    api.thenItSucceeds().thenTheSavedLevelIs('fit-02');
    await api.whenTheSavedGameOfTheLevelIsLookedFor('fit-01');
    api.thenASavedGameIsFound(false);
  });

  it('should_keep_the_record_of_another_level_when_a_level_is_started_again', async () => {
    const api = fit().givenTheWonLevels('fit-01').givenALevelInProgress('fit-01');
    await api.whenTheRecordIsNoted();
    await api.whenTheAppRestarts();

    await api.whenTheLevelStartsOverTheSavedGame('fit-02');

    api.thenItSucceeds().thenTheRecordIsAsNoted();
  });

  it('should_remove_the_record_of_the_level_when_the_same_level_is_started_again', async () => {
    const api = fit().givenTheWonLevels('fit-01').givenALevelInProgress('fit-01');
    await api.whenTheAppRestarts();

    await api.whenTheLevelStartsOverTheSavedGame('fit-01');

    api.thenItSucceeds().thenNoRecordIsSaved();
  });

  it('should_remove_the_saved_level_at_once_when_the_player_chooses_a_new_game', async () => {
    const api = fit().givenALevelInProgress('fit-01');
    await api.whenTheAppRestarts();
    await api.whenTheScreenOfTheLevelOpens('fit-01');

    await api.whenThePlayerChoosesANewGameOnTheScreen();

    api.thenTheScreenShowsSpaces(6).thenNoRecordIsSaved();
  });

  it('should_show_no_pending_score_when_a_level_is_saved', async () => {
    const api = fit().givenALevelInProgress('fit-01');

    await api.whenTheProgressIsLoaded();

    api.thenItSucceeds().thenTheLoadedHighScoreIs(undefined).thenTheSavedLevelIs('fit-01');
  });
});

describe('the end of a saved level', () => {
  it.each([
    ['lost', [['red']]],
    ['won', [Array<string>(10).fill('red')]],
  ])(
    'should_keep_the_saved_game_of_another_level_when_a_level_ends_before_it_writes',
    async (_end, stacks) => {
      const level = LevelFileMother.fixedSort({ levelId: 'sort-90', stacks });
      const api = sort()
        .givenTheBundledSortLevelsAreWon()
        .givenTheBackendLevels(level)
        .givenALevelInProgress('sort-01');
      await api.whenTheRecordIsNoted();
      await api.whenTheLevelStarts('sort-90');

      await api.whenAMoveIsPlayed();
      await api.whenTheResultOfTheGameIsShown();

      api.thenTheRecordIsAsNoted();
    },
  );

  it('should_remove_the_saved_game_when_the_level_that_wrote_it_is_lost', async () => {
    const level = LevelFileMother.fixedSort({ levelId: 'sort-90', stacks: [['red'], ['green']] });
    const api = sort().givenTheBundledSortLevelsAreWon().givenTheBackendLevels(level);
    await api.whenTheLevelStarts('sort-90');
    await api.whenAMoveIsPlayed();
    api.thenTheSavedLevelIs('sort-90');

    await api.whenAMoveIsPlayed();

    api.thenTheOutcomeShownIs(Outcome.gameOver).thenNoRecordIsSaved();
  });

  it('should_remove_the_saved_game_when_the_result_of_a_won_level_is_saved', async () => {
    const api = fit();
    await api.whenTheLevelStarts('fit-01');
    await api.whenTheWitnessMoveIsPlayed(0);
    await api.whenTheWitnessMoveIsPlayed(1);
    await api.whenTheWitnessMoveIsPlayed(2);

    await api.whenTheResultOfTheGameIsShown();

    api.thenNoRecordIsSaved();
  });

  it('should_keep_the_saved_game_when_the_save_of_a_winning_move_fails', async () => {
    const api = fit();
    await api.whenTheLevelStarts('fit-01');
    await api.whenTheWitnessMoveIsPlayed(0);
    await api.whenTheWitnessMoveIsPlayed(1);
    await api.whenTheRecordIsNoted();
    api.givenTheStoreRefusesTheWritesOf('progress:');

    await api.whenTheWitnessMoveIsPlayed(2);
    await api.whenTheResultOfTheGameIsShown();

    api.thenTheOutcomeShownIs(Outcome.victory).thenTheRecordIsAsNoted();
  });
});
