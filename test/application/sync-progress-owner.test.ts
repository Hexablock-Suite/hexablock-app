/** @jest-environment node */
import { FailureCode } from '../../src/application/result';
import { GameIdMother } from '../support/mothers/game-id-mother';
import { ProgressMother } from '../support/mothers/progress-mother';
import { SessionMother } from '../support/mothers/session-mother';
import { SyncProgressOwnerTestingApi } from '../support/testing-api/progress/sync-progress-owner-testing-api';

// Issue #46, judgment-day round 1: `SyncProgress` reads the owner of the progress once, sends the
// request outside the queue of the repository, and merges the answer into the progress that the
// store holds at that moment. So a save during the request survives (F1), and a sync writes only to
// the owner that it read at its start (F2). The tests run the real `LocalProgressRepository` over
// the in-memory store and look at its keys.

const FIT = GameIdMother.fit();
const LINES = GameIdMother.lines();
const ADA = SessionMother.ada();
const GRACE = SessionMother.grace();
const { fit, fitLevel, highScore, scored } = ProgressMother;

// The saved JSON of a Fit progress with the won level `fit-01`.
const FIT_01_SAVED = {
  version: 1,
  levels: [{ score: 0, levelId: 'fit-01', stars: 2, moves: 12, elapsedMs: 9000 }],
};

describe('SyncProgress and the progress saved during its request', () => {
  it('should_keep_the_won_level_when_a_save_lands_while_the_sync_request_is_pending', async () => {
    const api = await new SyncProgressOwnerTestingApi()
      .givenASignedInPlayer(ADA)
      .givenTheSavedProgress(ADA, FIT, FIT_01_SAVED)
      .givenTheBackendAnswers(fit(fitLevel('fit-01', 2, 12, 9000)))
      .whenAResultIsSavedDuringTheSync(FIT, fitLevel('fit-02', 3, 8, 4000));

    api
      .thenTheSaveSucceeds()
      .thenItSucceeds()
      .thenTheSavedProgressIs(ADA, FIT, {
        version: 1,
        levels: [
          { score: 0, levelId: 'fit-01', stars: 2, moves: 12, elapsedMs: 9000 },
          { score: 0, levelId: 'fit-02', stars: 3, moves: 8, elapsedMs: 4000 },
        ],
      });
  });

  it('should_keep_the_high_score_when_a_save_lands_while_the_sync_request_is_pending', async () => {
    const api = await new SyncProgressOwnerTestingApi()
      .givenASignedInPlayer(ADA)
      .givenTheSavedProgress(ADA, LINES, { version: 1, highScore: { score: 20 }, levels: [] })
      .givenTheBackendAnswers(scored(20))
      .whenAResultIsSavedDuringTheSync(LINES, highScore(50));

    api
      .thenTheSaveSucceeds()
      .thenItSucceeds()
      .thenTheSavedProgressIs(ADA, LINES, { version: 1, highScore: { score: 50 }, levels: [] });
  });
});

describe('SyncProgress and the owner of the progress', () => {
  it('should_merge_the_answer_into_the_progress_of_the_first_owner_when_the_session_changes_during_the_request', async () => {
    const api = await new SyncProgressOwnerTestingApi()
      .givenASignedInPlayer(ADA)
      .givenTheSavedProgress(ADA, FIT, FIT_01_SAVED)
      .givenTheBackendAnswers(fit(fitLevel('fit-02', 1, 40, 20000)))
      .whenThePlayerChangesDuringTheSync(FIT, GRACE);

    api
      .thenItSucceeds()
      .thenTheSavedProgressIs(ADA, FIT, {
        version: 1,
        levels: [
          { score: 0, levelId: 'fit-01', stars: 2, moves: 12, elapsedMs: 9000 },
          { score: 0, levelId: 'fit-02', stars: 1, moves: 40, elapsedMs: 20000 },
        ],
      })
      .thenTheAccountHasNoSavedProgress(GRACE, FIT);
  });

  it('should_write_nothing_to_the_anonymous_progress_when_the_session_cannot_be_read_again_during_the_sync', async () => {
    const api = await new SyncProgressOwnerTestingApi()
      .givenASignedInPlayer(ADA)
      .givenASessionStoreThatLocksAfter(2)
      .givenTheSavedProgress(ADA, FIT, FIT_01_SAVED)
      .givenTheBackendAnswers(fit(fitLevel('fit-02', 1, 40, 20000)))
      .whenTheSyncRuns(FIT);

    api.thenNoProgressWithNoAccountIsSaved(FIT);
  });

  it('should_give_sync_failed_and_write_nothing_when_the_session_cannot_be_read', async () => {
    const api = await new SyncProgressOwnerTestingApi()
      .givenASignedInPlayer(ADA)
      .givenASessionStoreThatLocksAfter(0)
      .whenTheSyncRuns(FIT);

    api
      .thenItFailsWith(FailureCode.syncFailed)
      .thenNoProgressWithNoAccountIsSaved(FIT)
      .thenTheAccountHasNoSavedProgress(ADA, FIT);
  });
});
