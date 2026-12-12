/** @jest-environment node */
import { FigureMother, type Figure } from '../support/mothers/figure-mother';
import { GameIdMother } from '../support/mothers/game-id-mother';
import { LevelFileMother } from '../support/mothers/level-file-mother';
import { SavedRecordMother } from '../support/mothers/saved-record-mother';
import { SavedLevelTestingApi } from '../support/testing-api/saved-game/saved-level-testing-api';

// Issue #531 (SAV-12 to SAV-14): a saved game of a Fit or Sort level keeps the copy of the level
// that the player played and its time. The tests run the use cases of a real composition root
// over the real repositories. A restart builds a new root over the same stores. The backend gives
// invented copies of the levels that the cases play, so no case plays a bundled file (#639).

afterEach(() => jest.restoreAllMocks());

const fit = () => new SavedLevelTestingApi();
const sort = () => new SavedLevelTestingApi(GameIdMother.sort());

const FIT_LEVELS = [
  [FigureMother.hex(), 'fit-01'],
  [FigureMother.square(), 'fit-square-01'],
  [FigureMother.triangle(), 'fit-triangle-01'],
] as const;

// No bundled Sort level uses a seed (#553), so the hexagon plays a seeded level of the backend.
// A level that only the backend has comes after the bundled Sort levels of the hexagon, so a case
// of `sort-90` reads their ids and wins each of them first (S3-12, issue #639).
const SORT_LEVELS = [
  [FigureMother.hex(), 'sort-90', 3],
  [FigureMother.square(), 'sort-square-01', 1],
  [FigureMother.triangle(), 'sort-triangle-01', 1],
] as const;

const SEEDED = LevelFileMother.seededSort('sort-90');

// A level that plays `ahead` moves more with no restart, and then the app restarts.
const leftFitLevel = (figure: Figure, levelId: string) =>
  new SavedLevelTestingApi(GameIdMother.fit(), figure)
    .givenAStartedLevel(levelId)
    .givenEveryKindOfFitMoveIsPlayed()
    .givenMovesPlayedAhead(3)
    .givenTheAppHasRestarted();
const leftSortLevel = (figure: Figure, levelId: string, ahead: number) =>
  new SavedLevelTestingApi(GameIdMother.sort(), figure)
    .givenTheBundledSortLevelsAreWon()
    .givenTheBackendLevels(SEEDED)
    .givenALevelInProgress(levelId)
    .givenAPlayedMove()
    .givenMovesPlayedAhead(ahead)
    .givenTheAppHasRestarted();

// The id of each level, the level that the player left before a restart, and the count of the
// moves that it played ahead.
const LEFT_LEVELS: readonly (readonly [string, () => SavedLevelTestingApi, number])[] = [
  ...FIT_LEVELS.map(([figure, id]) => [id, () => leftFitLevel(figure, id), 3] as const),
  ...SORT_LEVELS.map(
    ([figure, id, ahead]) => [id, () => leftSortLevel(figure, id, ahead), ahead] as const,
  ),
];

describe('ContinueSavedGame continues a saved level (SAV-09)', () => {
  it.each(FIT_LEVELS)(
    'should_save_each_kind_of_move_when_a_placed_and_turned_fit_piece_is_taken_back',
    async (figure, levelId) => {
      const api = new SavedLevelTestingApi(GameIdMother.fit(), figure)
        .givenAStartedLevel(levelId)
        .givenATurnedPiece();

      await api.whenThePieceIsTakenBack();

      api.thenTheRecordHoldsEachKindOfFitMove().thenTheSavedLevelIs(levelId);
    },
  );

  it.each(LEFT_LEVELS)(
    'should_find_the_saved_game_when_a_fit_or_sort_level_was_left_before_a_restart',
    async (levelId, leftLevel) => {
      const api = leftLevel();

      await api.whenTheSavedGameOfTheLevelIsLookedFor(levelId);

      api.thenASavedGameIsFound(true);
    },
  );

  it.each(LEFT_LEVELS)(
    'should_answer_the_same_state_when_a_fit_or_sort_level_is_continued_after_a_restart',
    async (_levelId, leftLevel) => {
      const api = leftLevel();

      await api.whenTheSavedGameIsContinued();

      api.thenItSucceeds().thenTheGameIsAsNoted();
    },
  );

  // The number of a move that the level played ahead starts at 1.
  it.each(
    LEFT_LEVELS.flatMap(([id, leftLevel, ahead]) =>
      Array.from({ length: ahead }, (_, index) => [id, index + 1, leftLevel] as const),
    ),
  )(
    'should_answer_the_same_next_moves_when_a_continued_fit_or_sort_level_plays_on',
    async (_levelId, number, leftLevel) => {
      const api = leftLevel()
        .givenTheSavedGameIsContinued()
        .givenTheMovesAheadArePlayedAgain(number - 1);

      await api.whenTheNextMoveAheadIsPlayedAgain();

      api.thenItSucceeds().thenTheMoveAnswersAsItDidWithNoRestart();
    },
  );

  // The continued `fit-01`. Its state after the history `steps` with no stop is noted.
  const continuedAfter = (...steps: ('undo' | 'redo')[]) =>
    fit()
      .givenAStartedLevel('fit-01')
      .givenEveryKindOfFitMoveIsPlayed()
      .givenTheStateWithNoStopIsNotedAfter(...steps)
      .givenTheAppHasRestarted()
      .givenTheSavedGameIsContinued();

  it('should_match_a_game_that_never_stopped_when_a_continued_fit_level_undoes_a_move', async () => {
    const api = continuedAfter('undo');

    await api.whenTheMoveIsUndone();

    api.thenItSucceeds().thenTheGameIsAsNoted();
  });

  it('should_match_a_game_that_never_stopped_when_a_continued_fit_level_undoes_a_second_move', async () => {
    const api = continuedAfter('undo', 'undo').givenTheMoveIsUndone();

    await api.whenTheMoveIsUndone();

    api.thenItSucceeds().thenTheGameIsAsNoted();
  });

  it('should_match_a_game_that_never_stopped_when_a_continued_fit_level_redoes_a_move', async () => {
    const api = continuedAfter('undo', 'undo', 'redo')
      .givenTheMoveIsUndone()
      .givenTheMoveIsUndone();

    await api.whenTheMoveIsRedone();

    api.thenItSucceeds().thenTheGameIsAsNoted();
  });

  it('should_continue_a_level_when_the_progress_no_longer_opens_it', async () => {
    const api = fit()
      .givenTheWonLevels('fit-01')
      .givenASavedLevelWhoseProgressNoLongerOpensIt('fit-02');
    await api.whenTheSavedGameIsContinued();

    api.thenItSucceeds().thenTheBoardHasSpaces(7);
  });

  it('should_keep_the_achievement_counters_when_a_continued_sort_level_with_cleared_stacks_plays_a_move', async () => {
    const level = LevelFileMother.fixedSort({
      levelId: 'sort-90',
      goals: 2,
      stacks: [Array<string>(10).fill('red'), ['green'], ['blue'], ['green']],
    });
    const api = sort()
      .givenTheBundledSortLevelsAreWon()
      .givenTheBackendLevels(level)
      .givenAStartedLevel('sort-90')
      .givenAMoveCountedForAnAchievement()
      .givenTheAppHasRestarted()
      .givenTheSavedGameIsContinued();

    await api.whenAMoveIsPlayed();

    await api.thenItSucceeds().thenNoAchievementCounterIsWrittenAgain();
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
    const api = sort()
      .givenTheBackendLevels(NEWER)
      .givenALevelInProgress('sort-01')
      .givenMovesPlayedAhead(1)
      .givenTheBackendLevels(NEWEST);

    await api.whenTheSavedGameIsContinued();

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
    const gone = sort()
      .givenTheBundledSortLevelsAreWon()
      .givenTheBackendLevels(BACKEND_ONLY)
      .givenALevelInProgress('sort-90')
      .givenMovesPlayedAhead(1)
      .givenTheBackendLevels();

    await gone.whenTheSavedGameIsContinued();

    gone.thenItSucceeds().thenTheGameIsAsNoted();
  });

  it('should_answer_the_same_next_moves_when_a_continued_level_that_is_gone_plays_on', async () => {
    const gone = sort()
      .givenTheBundledSortLevelsAreWon()
      .givenTheSavedLevelContinuedAfterBackendLevelsChanged('sort-90', BACKEND_ONLY);

    await gone.whenTheNextMoveAheadIsPlayedAgain();

    gone.thenItSucceeds().thenTheMoveAnswersAsItDidWithNoRestart();
  });

  it('should_refuse_to_start_a_missing_backend_level_when_the_backend_no_longer_lists_it', async () => {
    const gone = sort()
      .givenTheBundledSortLevelsAreWon()
      .givenTheSavedLevelContinuedAfterBackendLevelsChanged('sort-90', BACKEND_ONLY);

    await gone.whenTheLevelStarts('sort-90');

    gone.thenItFailsWith('level-not-found');
  });
});

describe('a saved level that cannot be continued (SAV-11)', () => {
  it.each(SavedRecordMother.brokenLevels())(
    'should_fail_the_continue_when_the_saved_level_holds_a_bad_part',
    async (_part, alter) => {
      const api = fit()
        .givenALevelInProgress('fit-01')
        .givenTheRecordIsAltered(alter)
        .givenTheAppHasRestarted();

      await api.whenTheSavedGameIsContinued();

      api.thenItFailsWith('load-failed').thenTheLogKeepsTheFailureOf('ContinueSavedGame');
    },
  );

  it('should_start_the_opened_level_anew_and_drop_the_record_when_the_screen_cannot_continue_it', async () => {
    const api = fit()
      .givenTheWonLevels('fit-01')
      .givenALevelInProgress('fit-02')
      .givenTheRecordIsAltered(SavedRecordMother.withBrokenLevelCopy)
      .givenTheAppHasRestarted()
      .givenTheScreenOfTheLevelIsOpen('fit-02');

    await api.whenThePlayerContinuesOnTheScreen();

    // `fit-02` has 7 cells, and the level of a start with no level id has 3.
    api.thenTheScreenShowsSpaces(7).thenTheScreenShowsNoError().thenNoRecordIsSaved();
  });
});

describe('KeepSavedGame keeps the time of a level (SAV-13)', () => {
  // `fit-01` after its first move and 10 seconds of play.
  const playedFor10Seconds = () =>
    fit().givenAStartedLevel('fit-01').givenTheWitnessMovesArePlayed(0).givenTimeHasPassed(10_000);
  const leftForAnHour = () =>
    playedFor10Seconds()
      .givenTheGameIsKept()
      .givenTheAppHasRestarted()
      .givenTimeHasPassed(3_600_000);
  const oneMoveFromTheWinAfterAnHourAway = () =>
    leftForAnHour()
      .givenTheSavedGameIsContinued()
      .givenTimeHasPassed(5_000)
      .givenTheWitnessMovesArePlayed(1);

  it('should_save_the_time_of_play_when_a_level_is_kept', async () => {
    const api = playedFor10Seconds();

    await api.whenTheGameIsKept();

    api.thenItSucceeds().thenTheSavedTimeIs(10_000);
  });

  it('should_not_count_the_time_away_when_a_level_is_continued_after_an_hour', async () => {
    const api = leftForAnHour();

    await api.whenTheSavedGameIsContinued();

    api.thenTheTimeShownIs(10_000);
  });

  it('should_add_the_new_time_to_the_saved_time_when_a_continued_level_is_won', async () => {
    const api = oneMoveFromTheWinAfterAnHourAway();

    await api.whenTheWitnessMoveIsPlayed(2);

    api.thenTheLevelIsWon().thenTheTimeShownIs(15_000);
  });

  it('should_store_the_time_of_play_with_no_time_away_when_the_result_of_a_continued_level_is_saved', async () => {
    const api = oneMoveFromTheWinAfterAnHourAway().givenTheWitnessMovesArePlayed(2);

    await api.whenTheResultOfTheGameIsShown();

    await api.thenTheStoredResultOfTheLevelIs('fit-01', 3, 15_000);
  });

  it('should_go_on_from_the_saved_time_when_the_replay_of_a_level_takes_long', async () => {
    const api = playedFor10Seconds().givenTheGameIsKept().givenTheAppHasRestarted();

    await api.whenTheSavedGameIsContinuedWithASlowReplay(60_000);

    api.thenTheTimeShownIs(10_000);
  });

  it('should_write_nothing_when_the_level_has_no_accepted_action', async () => {
    const api = fit()
      .givenTheWonLevels('fit-01')
      .givenALevelInProgress('fit-01')
      .givenTheRecordIsNoted()
      .givenAStartedLevel('fit-02')
      .givenTimeHasPassed(1_000);

    await api.whenTheGameIsKept();

    api.thenItSucceeds().thenTheRecordIsAsNoted();
  });

  const playedOnTheScreenFor10Seconds = () =>
    fit()
      .givenTheScreenOfTheLevelIsOpen('fit-01')
      .givenTheWitnessMovesArePlayed(0)
      .givenTimeHasPassed(10_000);
  const screenClosedForAnHour = () =>
    playedOnTheScreenFor10Seconds().givenTheScreenIsClosed().givenTimeHasPassed(3_600_000);

  it('should_save_the_time_of_play_when_the_screen_of_a_level_closes', async () => {
    const api = playedOnTheScreenFor10Seconds();

    await api.whenTheScreenCloses();

    api.thenTheSavedTimeIs(10_000);
  });

  it('should_ask_to_continue_when_the_screen_of_a_left_level_opens_again', async () => {
    const api = screenClosedForAnHour();

    await api.whenTheScreenOfTheLevelOpens('fit-01');

    api.thenTheScreenAsksToContinue(true);
  });

  it('should_not_count_the_time_away_when_a_screen_closes_before_the_player_answers', async () => {
    const api = screenClosedForAnHour().givenTheScreenOfTheLevelIsOpen('fit-01');

    await api.whenTheScreenCloses();

    api.thenTheSavedTimeIs(10_000);
  });

  it('should_write_nothing_when_the_level_has_ended', async () => {
    const api = fit()
      .givenAStartedLevel('fit-01')
      .givenTheWitnessMovesArePlayed(0, 1)
      .givenTheRecordIsNoted()
      .givenTheWitnessMovesArePlayed(2)
      .givenTimeHasPassed(1_000);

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
  // The player left `fit-01`, and `fit-02` is open too.
  const savedFirstLevel = () =>
    fit().givenTheWonLevels('fit-01').givenALevelInProgress('fit-01').givenTheRecordIsNoted();

  it('should_find_no_saved_game_and_keep_the_record_when_the_player_looks_at_another_level', async () => {
    const api = savedFirstLevel().givenTheAppHasRestarted();

    await api.whenTheSavedGameOfTheLevelIsLookedFor('fit-02');

    api.thenASavedGameIsFound(false).thenTheRecordIsAsNoted();
  });

  it('should_find_the_saved_game_and_keep_the_record_when_the_player_looks_at_the_saved_level', async () => {
    const api = savedFirstLevel().givenTheAppHasRestarted();

    await api.whenTheSavedGameOfTheLevelIsLookedFor('fit-01');

    api.thenASavedGameIsFound(true).thenTheRecordIsAsNoted();
  });

  it('should_show_the_level_with_no_question_when_the_screen_of_another_level_opens', async () => {
    const api = savedFirstLevel().givenTheAppHasRestarted();

    await api.whenTheScreenOfTheLevelOpens('fit-02');

    api.thenTheScreenAsksToContinue(false).thenTheScreenShowsSpaces(7).thenTheRecordIsAsNoted();
  });

  it('should_ask_to_continue_when_the_screen_of_the_saved_level_opens', async () => {
    const api = savedFirstLevel().givenTheAppHasRestarted();

    await api.whenTheScreenOfTheLevelOpens('fit-01');

    api.thenTheScreenAsksToContinue(true).thenTheRecordIsAsNoted();
  });

  it('should_keep_the_saved_game_when_another_level_starts', async () => {
    const api = savedFirstLevel();

    await api.whenTheLevelStarts('fit-02');

    api.thenTheRecordIsAsNoted();
  });

  it('should_replace_the_saved_game_when_another_level_gets_its_first_move', async () => {
    const api = savedFirstLevel().givenAStartedLevel('fit-02');

    await api.whenAMoveIsPlayed();

    api.thenItSucceeds().thenTheSavedLevelIs('fit-02');
  });

  it('should_find_no_saved_game_when_another_level_replaced_the_saved_level', async () => {
    const api = savedFirstLevel().givenALevelInProgress('fit-02');

    await api.whenTheSavedGameOfTheLevelIsLookedFor('fit-01');

    api.thenASavedGameIsFound(false);
  });

  it('should_keep_the_record_of_another_level_when_a_level_is_started_again', async () => {
    const api = savedFirstLevel().givenTheAppHasRestarted();

    await api.whenTheLevelStartsOverTheSavedGame('fit-02');

    api.thenItSucceeds().thenTheRecordIsAsNoted();
  });

  it('should_remove_the_record_of_the_level_when_the_same_level_is_started_again', async () => {
    const api = savedFirstLevel().givenTheAppHasRestarted();

    await api.whenTheLevelStartsOverTheSavedGame('fit-01');

    api.thenItSucceeds().thenNoRecordIsSaved();
  });

  it('should_remove_the_saved_level_at_once_when_the_player_chooses_a_new_game', async () => {
    const api = fit()
      .givenALevelInProgress('fit-01')
      .givenTheAppHasRestarted()
      .givenTheScreenOfTheLevelIsOpen('fit-01');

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
        .givenALevelInProgress('sort-01')
        .givenTheRecordIsNoted()
        .givenALevelInProgress('sort-90');

      await api.whenTheResultOfTheGameIsShown();

      api.thenTheRecordIsAsNoted();
    },
  );

  // The source of this level has two stacks, and they clear nothing. So its second move loses it.
  const lostOnItsSecondMove = () =>
    sort()
      .givenTheBundledSortLevelsAreWon()
      .givenTheBackendLevels(
        LevelFileMother.fixedSort({ levelId: 'sort-90', stacks: [['red'], ['green']] }),
      )
      .givenAStartedLevel('sort-90');

  it('should_save_the_level_when_a_move_does_not_end_it', async () => {
    const api = lostOnItsSecondMove();

    await api.whenAMoveIsPlayed();

    api.thenTheSavedLevelIs('sort-90');
  });

  it('should_remove_the_saved_game_when_the_level_that_wrote_it_is_lost', async () => {
    const api = lostOnItsSecondMove().givenAPlayedMove();

    await api.whenAMoveIsPlayed();

    api.thenTheLevelIsLost().thenNoRecordIsSaved();
  });

  it('should_remove_the_saved_game_when_the_result_of_a_won_level_is_saved', async () => {
    const api = fit().givenAStartedLevel('fit-01').givenTheWitnessMovesArePlayed(0, 1, 2);

    await api.whenTheResultOfTheGameIsShown();

    api.thenNoRecordIsSaved();
  });

  it('should_keep_the_saved_game_when_the_save_of_a_winning_move_fails', async () => {
    const api = fit()
      .givenAStartedLevel('fit-01')
      .givenTheWitnessMovesArePlayed(0, 1)
      .givenTheRecordIsNoted()
      .givenTheStoreRefusesTheWritesOf('progress:')
      .givenTheWitnessMovesArePlayed(2);

    await api.whenTheResultOfTheGameIsShown();

    api.thenTheLevelIsWon().thenTheRecordIsAsNoted();
  });
});
