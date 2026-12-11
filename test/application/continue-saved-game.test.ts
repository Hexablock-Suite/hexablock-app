/** @jest-environment node */
import { ContinueSavedGame } from '../../src/application/game/continue-saved-game';
import { FindSavedGame } from '../../src/application/game/find-saved-game';
import { TopologyId } from '../../src/domain/shared/topology-id';
import fitFixture from '../fixtures/saved-games/hexa-fit.json';
import linesFixture from '../fixtures/saved-games/hexa-lines.json';
import mergeFixture from '../fixtures/saved-games/hexa-merge.json';
import sortFixture from '../fixtures/saved-games/hexa-sort.json';
import { GameIdMother } from '../support/mothers/game-id-mother';
import { SessionMother } from '../support/mothers/session-mother';
import {
  ContinueSavedGameTestingApi,
  type RecordData,
  type SavedGameFixture,
} from '../support/testing-api/saved-game/continue-saved-game-testing-api';

// Issue #530 (SAV-09 to SAV-11): a saved game of Lines or Merge keeps how the game was played,
// and `ContinueSavedGame` builds the game again from it. The tests run the use cases of a real
// composition root over the real repositories. A restart builds a new root over the same stores.

afterEach(() => jest.restoreAllMocks());

const merge = () => new ContinueSavedGameTestingApi();
const lines = (figure: TopologyId = TopologyId.hex) =>
  new ContinueSavedGameTestingApi(GameIdMother.lines(), figure);

const FIGURES = [TopologyId.hex, TopologyId.square, TopologyId.triangle];

describe('ContinueSavedGame continues a saved game (SAV-09)', () => {
  it.each(
    [GameIdMother.lines(), GameIdMother.merge()].flatMap((gameId) =>
      FIGURES.map((figure) => [gameId, figure] as const),
    ),
  )(
    'should_answer_the_same_state_and_next_pieces_when_a_lines_or_merge_game_is_continued_after_a_restart',
    async (gameId, figure) => {
      const api = new ContinueSavedGameTestingApi(gameId, figure);
      await api.whenTheGameStarts();
      await api.whenAMoveIsPlayed();
      await api.whenAMoveIsPlayed();
      if (gameId.equals(GameIdMother.merge())) await api.whenTheMoveIsUndone();
      await api.whenAMoveIsPlayed();
      await api.whenTheGameIsNotedAndPlayedAhead(3);

      await api.whenTheAppRestarts();
      await api.whenTheSavedGameIsLookedFor();
      api.thenASavedGameIsFound(true);
      await api.whenTheSavedGameIsContinued();

      api.thenItSucceeds().thenTheGameIsAsNoted().thenNoContinueOfferIsAnswered();
      await api.whenTheMovesPlayedAheadArePlayed();
      api.thenTheMovesAnswerAsTheyDidWithNoRestart();
    },
  );

  it('should_undo_once_and_refuse_a_second_undo_when_a_merge_game_is_continued', async () => {
    const api = merge();
    await api.whenTheGameStarts();
    await api.whenAMoveIsPlayed();
    await api.whenTheStateIsNoted();
    await api.whenAMoveIsPlayed();

    await api.whenTheAppRestarts();
    await api.whenTheSavedGameIsContinued();
    api.thenTheMoveCanBeUndone(true);
    await api.whenTheMoveIsUndone();

    api.thenItSucceeds().thenTheMoveCanBeUndone(false);
    await api.whenTheMoveIsUndone();
    api.thenItFailsWith('nothing-to-undo');
  });

  it('should_keep_the_pending_score_out_of_the_progress_when_a_continued_game_plays_a_move', async () => {
    const api = merge().givenAGameInProgress();
    await api.whenAMoveIsPlayed();

    await api.whenTheAppRestarts();
    await api.whenTheSavedGameIsContinued();
    await api.whenAMoveIsPlayed();

    api
      .givenTheShownScoreIsNoted()
      .thenNoSaveFailureIsAnswered()
      .thenTheStoredHighScoreIs(undefined)
      .thenTheSavedPendingScoreMatchesTheNotedScore();
  });

  it('should_find_no_saved_game_when_no_action_was_accepted', async () => {
    const api = lines().givenAGameWithNoAcceptedMove();

    await api.whenTheSavedGameIsLookedFor();

    api.thenASavedGameIsFound(false);
  });
});

describe('ContinueSavedGame counts nothing for the achievements (SAV-10)', () => {
  it('should_keep_the_achievement_counters_when_a_lines_game_with_cleared_lines_is_continued', async () => {
    const api = lines();
    await api.whenTheGameStarts();
    await api.whenAMoveCountsForAnAchievement();

    await api.whenTheAppRestarts();
    await api.whenTheSavedGameIsContinued();
    // The next move of this game clears no line, so it writes no counter either. An event of the
    // replay that reaches this move would write one.
    await api.whenAMoveIsPlayed();
    await api.whenTheResultSyncSettles();

    api.thenItSucceeds().thenNoAchievementCounterIsWrittenAgain();
  });
});

// The stored high score of each case is 1, below the score of the game in progress.
const STORED = 1;

const altered = (change: (record: RecordData) => Partial<RecordData>) => (record: RecordData) =>
  JSON.stringify({ ...record, ...change(record) });

// Each kind of record that cannot be continued, and whether it still holds its pending score.
const BAD_RECORDS: readonly (readonly [string, (record: RecordData) => string, boolean])[] = [
  ['a text that is not JSON', () => 'not json', false],
  ['an older version', altered((r) => ({ version: r.version - 1 })), true],
  ['an unknown version', altered((r) => ({ version: r.version + 1 })), true],
  ['a move that names no way', altered((r) => ({ actions: [...r.actions, { move: 'up' }] })), true],
  ['a refused action', altered((r) => ({ actions: [...r.actions, 'undo', 'undo'] })), true],
  ['another score', altered((r) => ({ score: r.score + 1 })), true],
  ['another count of spaces', altered((r) => ({ occupiedSpaces: r.occupiedSpaces + 1 })), true],
  ['a count of moves of a game with none', altered(() => ({ moves: 1 })), true],
];

describe('a saved game that cannot be continued (SAV-11)', () => {
  it.each(BAD_RECORDS)(
    'should_start_a_new_game_and_keep_the_progress_when_the_saved_record_cannot_be_continued',
    async (_kind, alter, keepsTheScore) => {
      const api = merge().givenAStoredHighScore(STORED).givenAGameInProgress();
      await api.whenAMoveIsPlayed();
      api.givenTheShownScoreIsNoted();
      await api.whenTheAppRestarts();
      await api.whenTheRecordIsAltered(alter);

      await api.whenTheSavedGameIsLookedFor();
      await api.whenTheSavedGameIsContinued();

      api.thenItFailsWith('load-failed').thenTheLogKeepsTheFailureOf('ContinueSavedGame');
      await api.whenTheGameStarts();
      api.thenItSucceeds().thenTheScoreShownIs(0);
      await api.whenTheLeftGameIsEnded();
      api.thenItSucceeds().thenTheStoredHighScoreIsTheNotedScoreIf(keepsTheScore, STORED);
    },
  );

  it.each(BAD_RECORDS)(
    'should_start_a_new_game_when_the_saved_game_cannot_be_continued',
    async (_kind, alter, keepsTheScore) => {
      const api = merge().givenAStoredHighScore(STORED).givenAGameInProgress();
      await api.whenAMoveIsPlayed();
      api.givenTheShownScoreIsNoted();
      await api.whenTheAppRestarts();
      await api.whenTheRecordIsAltered(alter);

      await api.whenTheSavedGameIsContinuedOrANewGameStarts();

      api
        .thenItSucceeds()
        .thenTheScoreShownIs(0)
        .thenTheLogKeepsTheFailureOf('ContinueSavedGame')
        .thenTheStoredHighScoreIsTheNotedScoreIf(keepsTheScore, STORED);
    },
  );

  it.each(BAD_RECORDS)(
    'should_show_a_new_board_with_no_error_when_the_saved_record_cannot_be_continued',
    async (_kind, alter) => {
      const api = merge().givenAGameInProgress();
      await api.whenTheRecordIsAltered(alter);
      await api.whenTheAppRestarts();

      await api.whenTheGameScreenOpens();
      await api.whenThePlayerContinuesOnTheScreen();

      api.thenTheScreenAsksToContinue(false).thenTheScreenShowsABoard().thenTheScreenShowsNoError();
    },
  );
});

describe('a saved game that cannot be read (SAV-15)', () => {
  it('should_fail_with_read_failed_when_the_store_refuses_the_search_for_a_saved_game', async () => {
    const api = merge().givenAGameInProgress();
    await api.whenTheNextReadOfTheSavedGameFails();

    await api.whenTheSavedGameIsLookedFor();

    api.thenItFailsWith('read-failed').thenTheLogKeepsTheFailureOf('FindSavedGame', 'read-failed');
  });

  it('should_fail_with_read_failed_when_the_store_refuses_the_read_of_the_game_to_continue', async () => {
    const api = merge().givenAGameInProgress();
    await api.whenTheNextReadOfTheSavedGameFails();

    await api.whenTheSavedGameIsContinued();

    api
      .thenItFailsWith('read-failed')
      .thenTheLogKeepsTheFailureOf('ContinueSavedGame', 'read-failed');
  });

  it('should_fail_with_read_failed_when_find_saved_game_cannot_read_the_owner', async () => {
    const savedGame = {
      savedPlayOf: () => Promise.resolve(undefined),
      continueWith: () => {},
    };
    const progress = { owner: () => Promise.reject(new Error('The keychain refuses the read.')) };

    const answer = await new FindSavedGame(savedGame, progress).execute({});

    expect(answer.ok ? 'success' : answer.error.code).toBe('read-failed');
  });

  it('should_fail_with_read_failed_when_continue_saved_game_cannot_read_the_owner', async () => {
    const savedGame = {
      savedPlayOf: () => Promise.resolve(undefined),
      continueWith: () => {},
    };
    const progress = { owner: () => Promise.reject(new Error('The keychain refuses the read.')) };
    const factories = {
      factoryFor: (): never => {
        throw new Error('No factory builds a game with no owner.');
      },
    };

    const answer = await new ContinueSavedGame(savedGame, factories, progress).execute({});

    expect(answer.ok ? 'success' : answer.error.code).toBe('read-failed');
  });
});

describe('OpenGame and ContinueOrStartGame over a saved game that cannot be read (SAV-15)', () => {
  it('should_start_no_game_and_keep_the_record_when_the_search_for_the_saved_game_fails', async () => {
    const api = merge().givenAGameInProgress();
    await api.whenAMoveIsPlayed();
    api.givenTheSavedGameTextIsNoted();
    await api.whenTheNextReadOfTheSavedGameFails();

    await api.whenTheGameIsOpened();

    api
      .thenItFailsWith('read-failed')
      .thenTheLogKeepsTheFailureOf('FindSavedGame', 'read-failed')
      .thenTheSavedGameTextMatchesTheNotedText();
  });

  it('should_start_no_game_and_keep_the_record_when_the_read_of_the_game_to_continue_fails', async () => {
    const api = merge().givenAGameInProgress();
    await api.whenAMoveIsPlayed();
    api.givenTheSavedGameTextIsNoted();
    await api.whenTheNextReadOfTheSavedGameFails();

    await api.whenTheSavedGameIsContinuedOrANewGameStarts();

    api
      .thenItFailsWith('read-failed')
      .thenTheLogKeepsTheFailureOf('ContinueSavedGame', 'read-failed')
      .thenTheSavedGameTextMatchesTheNotedText();
  });
});

describe('OpenGame opens a game (SAV-09, SAV-11)', () => {
  it('should_start_a_new_game_when_no_saved_game_waits', async () => {
    const api = merge();

    await api.whenTheGameIsOpened();

    api.thenItSucceeds().thenTheOpeningWaitsForTheAnswerOfThePlayer(false).thenTheScoreShownIs(0);
  });

  it('should_start_nothing_and_change_nothing_when_a_saved_game_waits', async () => {
    const api = merge().givenAGameInProgress();
    await api.whenAMoveIsPlayed();
    api.givenTheSavedGameTextIsNoted();
    await api.whenTheAppRestarts();

    await api.whenTheGameIsOpened();

    api
      .thenItSucceeds()
      .thenTheOpeningWaitsForTheAnswerOfThePlayer(true)
      .thenTheSavedGameTextMatchesTheNotedText();
  });

  it('should_start_a_new_game_when_the_saved_game_that_is_found_cannot_be_continued', async () => {
    const api = merge().givenAStoredHighScore(STORED).givenAGameInProgress();
    await api.whenAMoveIsPlayed();
    api.givenTheShownScoreIsNoted();
    await api.whenTheAppRestarts();
    await api.whenTheRecordIsAltered((record) => JSON.stringify({ ...record, version: 99 }));

    await api.whenTheGameIsOpened();

    api
      .thenItSucceeds()
      .thenTheOpeningWaitsForTheAnswerOfThePlayer(false)
      .thenTheScoreShownIs(0)
      .thenTheLogKeepsTheFailureOf('FindSavedGame')
      .thenTheStoredHighScoreMatchesTheNotedScore();
  });
});

describe('the question of the game screen', () => {
  it('should_play_nothing_when_a_move_arrives_while_the_question_is_open', async () => {
    const api = merge().givenAGameInProgress();
    await api.whenAMoveIsPlayed();
    api.givenTheSavedGameTextIsNoted();
    await api.whenTheGameScreenOpens();

    await api.whenAMoveArrivesOnTheScreen();

    api
      .thenTheScreenAsksToContinue(true)
      .thenTheSavedGameTextMatchesTheNotedText()
      .thenTheScreenShowsNoError();
  });

  it('should_change_nothing_when_the_player_leaves_the_question', async () => {
    const api = merge().givenAGameInProgress();
    await api.whenAMoveIsPlayed();
    api.givenTheSavedGameTextIsNoted();
    await api.whenTheAppRestarts();

    await api.whenTheGameScreenOpens();
    await api.whenTheGameScreenOpens();

    api
      .thenTheScreenAsksToContinue(true)
      .thenTheStoredHighScoreIs(undefined)
      .thenTheSavedGameTextMatchesTheNotedText();
  });
});

describe('EndSavedGame and a new game over a saved one', () => {
  it('should_save_the_old_score_once_when_the_player_starts_a_new_game_over_a_saved_one', async () => {
    const api = merge().givenASignedInPlayer().givenAGameInProgress();
    await api.whenAMoveIsPlayed();
    api.givenTheShownScoreIsNoted();
    await api.whenTheAppRestarts();
    await api.whenTheSavedGameIsLookedFor();
    api.thenASavedGameIsFound(true);

    await api.whenTheGameStarts();
    await api.whenTheLeftGameIsEnded();
    await api.whenThePendingSyncRuns();
    await api.whenTheLeftGameIsEnded();

    api
      .thenNoPendingSyncIsHandedBack()
      .thenTheStoredHighScoreMatchesTheNotedScore(SessionMother.adaId())
      .thenAdaHasNoSavedGame()
      .thenTheSentHighScoresIncludeTheNotedScore();
    await api.whenTheSavedGameIsLookedFor();
    api.thenASavedGameIsFound(false);
  });
});

// One saved record of each variant that can be continued. A change of a rule or of a draw makes
// an old record replay to another board: then raise the version of the move codec of that variant
// and write its fixture again. The other fixtures stay as they are (#705).
describe('the fixture record of each variant', () => {
  it.each([
    [GameIdMother.lines(), linesFixture as SavedGameFixture],
    [GameIdMother.fit(), fitFixture as SavedGameFixture],
    [GameIdMother.sort(), sortFixture as SavedGameFixture],
    [GameIdMother.merge(), mergeFixture as SavedGameFixture],
  ])(
    'should_replay_to_the_known_board_when_the_fixture_record_of_a_variant_is_continued',
    async (gameId, fixture) => {
      const api = new ContinueSavedGameTestingApi(gameId).givenTheSavedGameText(
        JSON.stringify(fixture.record),
      );

      await api.whenTheSavedGameIsContinued();

      api.thenItSucceeds().thenTheBoardIs(fixture.board);
    },
  );
});
