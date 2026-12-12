/** @jest-environment node */
import type { FinishGameRequest } from '../../src/application/game/finish-game';
import { Outcome } from '../../src/domain/engine/events/outcome';
import { LevelId } from '../../src/domain/progress/level-id';
import { LevelStatus } from '../../src/domain/progress/level-status';
import { ElapsedTime } from '../../src/domain/shared/elapsed-time';
import { Moves } from '../../src/domain/shared/moves';
import { Score } from '../../src/domain/shared/score';
import { GameIdMother } from '../support/mothers/game-id-mother';
import { SessionMother } from '../support/mothers/session-mother';
import { FinishGameTestingApi } from '../support/testing-api/finish/finish-game-testing-api';

// Issue #518 (SAV-03, SAV-04, RES-01, RES-02, SYN-07): `FinishGame` ends a game. It decides what is
// saved, saves it through `SaveProgress`, answers what the player can do next and hands back the
// pending sync. The tests run the real use cases over the real local repository on a store in
// memory, the real `BundledLevelRepository` over the invented level files of Fit on the square of
// `LevelFileMother`, so no case reads a bundled level (issue #639), and the real session manager on
// a secure store in memory. Only the store, the secure store and the progress gateway of the
// backend are doubles.

const FIT = GameIdMother.fit();
const LINES = GameIdMother.lines();

// The end of a game: a level game gives its level id, its moves and its time,
// and a game with no levels gives neither.
function ending(
  outcome: Outcome,
  score: number,
  level?: { levelId: string; moves: number; elapsedMs: number },
): FinishGameRequest {
  return {
    outcome,
    score: Score.of(score),
    ...(level === undefined
      ? {}
      : {
          levelId: LevelId.of(level.levelId),
          moves: Moves.of(level.moves),
          elapsedMs: ElapsedTime.ofMs(level.elapsedMs),
        }),
  };
}

const won = (levelId: string) => ending(Outcome.victory, 0, { levelId, moves: 2, elapsedMs: 1000 });
const lost = (levelId: string) =>
  ending(Outcome.gameOver, 0, { levelId, moves: 5, elapsedMs: 1000 });

describe('FinishGame and the save (SAV-03, SAV-04)', () => {
  it('should_save_the_level_result_when_the_level_is_won', async () => {
    const api = await new FinishGameTestingApi(FIT).whenTheGameEnds(won('fit-square-01'));

    api.thenThereIsNoFailure();
    await api.thenTheLevelIsListed('fit-square-01');
    api.thenTheListedLevelHasStars().thenTheListedLevelIs(LevelStatus.completed);
  });

  it('should_save_nothing_when_the_level_is_lost', async () => {
    const api = await new FinishGameTestingApi(FIT).whenTheGameEnds(lost('fit-square-01'));

    api.thenThereIsNoFailure();
    await api.thenTheSavedProgressIsReadAfterARestart();
    api.thenNoProgressIsSaved();
  });

  it('should_save_the_first_score_when_a_game_with_no_levels_ends', async () => {
    const api = new FinishGameTestingApi(LINES);

    await api.whenTheGameEnds(ending(Outcome.gameOver, 130));
    await api.thenTheSavedProgressIsReadAfterARestart();

    api.thenTheSavedHighScoreIs(Score.of(130));
  });

  it('should_save_a_higher_score_when_a_game_with_no_levels_ends', async () => {
    const api = new FinishGameTestingApi(LINES).givenTheGameHasEnded(ending(Outcome.gameOver, 130));

    await api.whenTheGameEnds(ending(Outcome.victory, 240));
    await api.thenTheSavedProgressIsReadAfterARestart();

    api.thenTheSavedHighScoreIs(Score.of(240));
  });
});

describe('FinishGame and the next step of the player (RES-01, RES-02)', () => {
  it('should_answer_the_next_level_when_it_exists_and_is_open', async () => {
    const api = await new FinishGameTestingApi(FIT).whenTheGameEnds(won('fit-square-01'));

    api.thenTheNextChoiceIs('fit-square-02');
  });

  it('should_answer_no_next_level_when_the_won_level_is_the_last_one_of_the_figure', async () => {
    const api = new FinishGameTestingApi(FIT)
      .givenTheGameHasEnded(won('fit-square-01'))
      .givenTheGameHasEnded(won('fit-square-02'));

    await api.whenTheGameEnds(won('fit-square-03'));

    await api.thenTheLevelIsListed('fit-square-03');
    api.thenThereIsNoFailure().thenTheNextChoiceIs(undefined);
  });

  // A failed save keeps the won level open, so the next level stays locked.
  it('should_answer_no_next_level_when_the_next_one_is_locked', async () => {
    const api = await new FinishGameTestingApi(FIT)
      .givenAFullDisk()
      .whenTheGameEnds(won('fit-square-01'));

    await api.thenTheLevelIsListed('fit-square-02');
    api
      .thenTheListedLevelIs(LevelStatus.locked)
      .thenTheNextChoiceIs(undefined)
      .thenTheFailureOfTheEndIs('save-failed');
  });

  it('should_offer_a_retry_of_the_same_level_when_a_level_is_lost', async () => {
    const api = await new FinishGameTestingApi(FIT).whenTheGameEnds(lost('fit-square-02'));

    api.thenTheNextChoiceIs('retry');
  });

  it('should_offer_a_new_start_when_a_game_with_no_levels_is_lost', async () => {
    const api = new FinishGameTestingApi(LINES);

    await api.whenTheGameEnds(ending(Outcome.gameOver, 130));

    api.thenTheNextChoiceIs('new-start');
  });

  it('should_offer_a_new_start_when_a_game_with_no_levels_is_won', async () => {
    const api = new FinishGameTestingApi(LINES);

    await api.whenTheGameEnds(ending(Outcome.victory, 2048));

    api.thenTheNextChoiceIs('new-start');
  });
});

describe('FinishGame and the result sign (#679)', () => {
  // The result sign shows the stars of the won level. They are the stars that the level keeps
  // after the save, as the list of the levels gives them, so the sign copies no star rule.
  it('should_answer_the_kept_stars_of_the_won_level_when_a_level_is_won', async () => {
    const api = await new FinishGameTestingApi(FIT).whenTheGameEnds(won('fit-square-01'));

    await api.thenTheLevelIsListed('fit-square-01');
    api
      .thenTheAnsweredStarsAre(3)
      .thenTheListedLevelHasStars()
      .thenTheAnsweredStarsAreTheListedStars();
  });

  it('should_answer_no_stars_when_a_level_is_lost', async () => {
    const api = await new FinishGameTestingApi(FIT).whenTheGameEnds(lost('fit-square-01'));
    api.thenNoStarsAreAnswered();
  });

  it('should_answer_no_stars_when_a_game_with_no_levels_ends', async () => {
    const api = await new FinishGameTestingApi(LINES).whenTheGameEnds(
      ending(Outcome.gameOver, 130),
    );

    api.thenNoStarsAreAnswered();
  });

  // The ribbon «Tu mejor N» of a game with no levels: the high score after the save of this end.
  it('should_answer_the_high_score_after_the_save_when_a_game_with_no_levels_ends', async () => {
    const api = new FinishGameTestingApi(LINES);

    await api.whenTheGameEnds(ending(Outcome.gameOver, 130));

    api.thenTheAnsweredHighScoresAre(130);
  });

  it('should_answer_the_kept_high_score_when_a_worse_game_with_no_levels_ends', async () => {
    const api = new FinishGameTestingApi(LINES).givenTheGameHasEnded(ending(Outcome.gameOver, 130));

    await api.whenTheGameEnds(ending(Outcome.gameOver, 90));

    api.thenTheAnsweredHighScoresAre(130);
  });

  it('should_answer_the_new_high_score_when_a_better_game_with_no_levels_ends', async () => {
    const api = new FinishGameTestingApi(LINES)
      .givenTheGameHasEnded(ending(Outcome.gameOver, 130))
      .givenTheGameHasEnded(ending(Outcome.gameOver, 90));

    await api.whenTheGameEnds(ending(Outcome.gameOver, 240));

    api.thenTheGivenAnsweredHighScoresAre(130, 130).thenTheAnsweredHighScoresAre(240);
  });

  // RES-03: the ribbon «¡Nuevo récord!» and its confetti (#294): `FinishGame` passes on the answer
  // of `SaveProgress`. Only an end that raises the high score is a new record.
  it('should_answer_a_new_record_when_the_first_score_is_saved', async () => {
    const api = new FinishGameTestingApi(LINES);

    await api.whenTheGameEnds(ending(Outcome.gameOver, 130));

    api.thenTheNewRecordAnswersAre(true);
  });

  it('should_not_answer_a_new_record_when_a_worse_score_is_saved', async () => {
    const api = new FinishGameTestingApi(LINES).givenTheGameHasEnded(ending(Outcome.gameOver, 130));

    await api.whenTheGameEnds(ending(Outcome.gameOver, 90));

    api.thenThereIsNoFailure().thenTheNewRecordAnswersAre(false);
  });

  it('should_answer_a_new_record_when_a_better_score_is_saved', async () => {
    const api = new FinishGameTestingApi(LINES)
      .givenTheGameHasEnded(ending(Outcome.gameOver, 130))
      .givenTheGameHasEnded(ending(Outcome.gameOver, 90));

    await api.whenTheGameEnds(ending(Outcome.gameOver, 240));

    api.thenTheGivenNewRecordAnswersAre(true, false).thenTheNewRecordAnswersAre(true);
  });

  // RES-03: a failed save keeps no record, so the sign shows none, even for a better score (#294).
  it('should_answer_no_new_record_when_the_save_of_a_better_result_fails', async () => {
    const api = await new FinishGameTestingApi(LINES)
      .givenAFullDisk()
      .whenTheGameEnds(ending(Outcome.gameOver, 130));

    api.thenTheFailureOfTheEndIs('save-failed').thenTheNewRecordAnswersAre(false);
  });

  // #704: the end of the game says what the sign shows for a record, so the presenter infers no
  // kind of game from a missing `stars`.
  it('should_answer_the_record_ribbon_when_the_first_score_is_saved', async () => {
    const api = new FinishGameTestingApi(LINES);

    await api.whenTheGameEnds(ending(Outcome.gameOver, 130));

    api.thenTheNewRecordAnswersAre(true).thenTheRecordRibbonAnswersAre(true);
  });

  it('should_answer_no_record_ribbon_when_a_worse_score_is_saved', async () => {
    const api = new FinishGameTestingApi(LINES).givenTheGameHasEnded(ending(Outcome.gameOver, 130));

    await api.whenTheGameEnds(ending(Outcome.gameOver, 90));

    api
      .thenThereIsNoFailure()
      .thenTheNewRecordAnswersAre(false)
      .thenTheRecordRibbonAnswersAre(false);
  });

  it('should_answer_no_record_ribbon_when_a_won_level_makes_a_new_record', async () => {
    const api = await new FinishGameTestingApi(FIT).whenTheGameEnds(won('fit-square-01'));

    api.thenTheNewRecordAnswersAre(true).thenTheRecordRibbonAnswersAre(false);
  });

  it('should_answer_no_high_score_when_a_game_with_levels_ends', async () => {
    const api = await new FinishGameTestingApi(FIT).whenTheGameEnds(won('fit-square-01'));

    api.thenTheAnsweredHighScoresAre(undefined);
  });
});

describe('FinishGame and the sync after the save (SYN-07)', () => {
  // The answer comes before the sync, so the screen shows the result first (#46).
  it('should_hand_back_a_pending_sync_when_a_save_succeeds', async () => {
    const api = await new FinishGameTestingApi(LINES)
      .givenASignedInPlayer(SessionMother.ada())
      .whenTheGameEnds(ending(Outcome.gameOver, 130));

    api.thenNothingIsSent().thenAPendingSyncIsHandedBack();
    await api.whenThePendingSyncRuns();

    api.thenTheSyncSucceeds().thenTheSentGamesAre(LINES);
  });

  it('should_hand_back_no_sync_when_a_level_is_lost', async () => {
    const api = await new FinishGameTestingApi(FIT)
      .givenASignedInPlayer(SessionMother.ada())
      .whenTheGameEnds(lost('fit-square-01'));

    api.thenNoPendingSyncIsHandedBack().thenNothingIsSent();
  });

  it('should_hand_back_no_sync_when_the_save_fails', async () => {
    const api = await new FinishGameTestingApi(LINES)
      .givenASignedInPlayer(SessionMother.ada())
      .givenAFullDisk()
      .whenTheGameEnds(ending(Outcome.gameOver, 130));

    api.thenNoPendingSyncIsHandedBack().thenTheFailureOfTheEndIs('save-failed').thenNothingIsSent();
  });

  it('should_answer_session_expired_when_the_pending_sync_gets_a_refused_token', async () => {
    const api = await new FinishGameTestingApi(LINES)
      .givenASignedInPlayer(SessionMother.ada())
      .givenTheBackendRefusesTheToken()
      .givenThePendingSyncIsHandedBack(ending(Outcome.gameOver, 130));

    await api.whenThePendingSyncRuns();

    api.thenTheSyncFailsWith('session-expired').thenTheSentGamesAre(LINES);
  });
});
