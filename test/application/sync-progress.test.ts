/** @jest-environment node */
import { FailureCode } from '../../src/application/result';
import { GameIdMother } from '../support/mothers/game-id-mother';
import { ProgressMother } from '../support/mothers/progress-mother';
import { SessionMother } from '../support/mothers/session-mother';
import { SyncProgressBackendTestingApi } from '../support/testing-api/progress/sync-progress-backend-testing-api';
import { SyncProgressTestingApi } from '../support/testing-api/progress/sync-progress-testing-api';

// Issue #46 (APP-FR-13, D27): `SyncProgress` sends the local progress of one game to the backend
// through the `ProgressGateway` port and merges the answer into the local progress (DS-12).
// The progress played with no account merges into the first account that signs in.
// A failed sync never loses local progress. A refused token gives `session-expired`, and since #481
// `SessionAspect` clears the session, not the use case.

const ADA = SessionMother.ada();
const { fit, fitLevel } = ProgressMother;

// A signed-in player of Hexa Fit.
const signedIn = () => new SyncProgressTestingApi().givenASignedInPlayer(ADA);
// The progress of the account that most cases start from.
const local = () => fit(fitLevel('fit-01', 2, 12, 9000));

describe('SyncProgress', () => {
  it('should_send_nothing_and_change_nothing_when_no_player_signed_in', async () => {
    const api = await new SyncProgressTestingApi()
      .givenNoSession()
      .givenAProgressPlayedWithNoAccount(local())
      .whenTheProgressSyncs();

    api
      .thenItSucceedsWith(undefined)
      .thenNothingIsSent()
      .thenTheAccountHasNoProgress()
      .thenTheProgressPlayedWithNoAccountStays();
  });

  it('should_send_the_local_progress_with_the_session_when_a_player_signed_in', async () => {
    const api = await signedIn().givenTheProgressOfTheAccount(local()).whenTheProgressSyncs();

    api.thenOneProgressIsSent().thenItIsSentWithTheSession(ADA).thenTheSentProgressIs(local());
  });

  it('should_read_and_write_the_progress_of_the_player_when_a_player_signed_in', async () => {
    const api = await signedIn().givenTheProgressOfTheAccount(local()).whenTheProgressSyncs();

    api.thenTheLoadAndTheUpdateAreForThePlayerOf(ADA);
  });

  it('should_keep_the_merged_answer_when_the_backend_holds_results_of_another_device', async () => {
    const better = fitLevel('fit-01', 3, 10, 8000);
    const other = fitLevel('fit-02', 1, 40, 20000);

    const api = await signedIn()
      .givenTheProgressOfTheAccount(local())
      .givenTheBackendKeeps(fit(better, other))
      .whenTheProgressSyncs();

    api.thenItSucceedsWith(undefined).thenTheProgressOfTheAccountIs(fit(better, other));
  });

  // SYN-02 (DS-4, DS-12): on equal stars, fewer moves win, and the moves come before the time.
  // So the answer with more moves loses, though its time is shorter.
  it('should_keep_the_local_level_result_when_the_answer_has_the_same_stars_and_more_moves', async () => {
    const api = await signedIn()
      .givenTheProgressOfTheAccount(local())
      .givenTheBackendKeeps(fit(fitLevel('fit-01', 2, 15, 5000)))
      .whenTheProgressSyncs();

    api.thenItSucceedsWith(undefined).thenTheProgressOfTheAccountIs(local());
  });

  // SYN-02 (DS-4, DS-12): on equal stars and equal moves, less time wins.
  it('should_keep_the_local_level_result_when_the_answer_has_the_same_stars_and_moves_and_more_time', async () => {
    const api = await signedIn()
      .givenTheProgressOfTheAccount(local())
      .givenTheBackendKeeps(fit(fitLevel('fit-01', 2, 12, 12000)))
      .whenTheProgressSyncs();

    api.thenItSucceedsWith(undefined).thenTheProgressOfTheAccountIs(local());
  });

  // SYN-05 (D27, DS-5): the backend asks for the time of each level result.
  // A level result with no time is not sent, and the rest of the progress still goes.
  it('should_leave_a_level_result_with_no_time_out_of_the_sent_progress_when_the_progress_syncs', async () => {
    const api = await signedIn()
      .givenTheProgressOfTheAccount(fit(fitLevel('fit-01', 2, 12), fitLevel('fit-02', 3, 8, 4000)))
      .whenTheProgressSyncs();

    api
      .thenItSucceedsWith(undefined)
      .thenOneProgressIsSent()
      .thenTheSentProgressIs(fit(fitLevel('fit-02', 3, 8, 4000)));
  });

  // SYN-05: the result with no time stays in the stored progress after the merge of the answer.
  it('should_keep_a_level_result_with_no_time_on_the_device_when_the_sync_succeeds', async () => {
    const both = () => fit(fitLevel('fit-01', 2, 12), fitLevel('fit-02', 3, 8, 4000));

    const api = await signedIn()
      .givenTheProgressOfTheAccount(both())
      .givenTheBackendKeeps(fit(fitLevel('fit-02', 3, 8, 4000)))
      .whenTheProgressSyncs();

    api.thenItSucceedsWith(undefined).thenTheProgressOfTheAccountIs(both());
  });

  // D27: the progress played with no account merges into the first account that signs in.
  describe('with an account and a progress played with no account', () => {
    const played = () => fit(fitLevel('fit-01', 3, 10, 5000), fitLevel('fit-02', 2, 20, 7000));
    const bothProgresses = () =>
      signedIn()
        .givenTheProgressOfTheAccount(fit(fitLevel('fit-01', 1, 30, 9000)))
        .givenAProgressPlayedWithNoAccount(played());

    it('should_merge_the_anonymous_progress_into_the_account_when_the_player_signed_in', async () => {
      const api = await bothProgresses().whenTheProgressSyncs();

      api.thenItSucceeds().thenTheProgressOfTheAccountIs(played());
    });

    it('should_send_the_merged_progress_when_the_player_signed_in', async () => {
      const api = await bothProgresses().whenTheProgressSyncs();

      api.thenTheSentProgressIs(played());
    });

    it('should_forget_the_anonymous_progress_when_the_account_keeps_it', async () => {
      const api = await bothProgresses().whenTheProgressSyncs();

      api.thenTheProgressPlayedWithNoAccountIsForgotten();
    });
  });

  it('should_merge_the_anonymous_progress_into_a_new_progress_when_the_account_has_no_local_progress', async () => {
    const played = () => fit(fitLevel('fit-01', 3, 10, 5000));

    const api = await signedIn().givenAProgressPlayedWithNoAccount(played()).whenTheProgressSyncs();

    api
      .thenTheProgressOfTheAccountIs(played())
      .thenOneProgressIsSent()
      .thenTheProgressPlayedWithNoAccountIsForgotten();
  });

  // SYN-03 (#468): with a session and no local progress, a sync sends an empty progress.
  // The empty answer leaves an empty local record.
  it('should_send_an_empty_progress_when_the_game_has_no_local_progress', async () => {
    const api = await signedIn().whenTheProgressSyncs();

    api
      .thenItSucceedsWith(undefined)
      .thenOneProgressIsSent()
      .thenItIsSentWithTheSession(ADA)
      .thenTheSentProgressIs(fit())
      .thenTheProgressOfTheAccountIs(fit());
  });

  // SYN-03: a new device gets the progress that the backend holds.
  it('should_keep_the_backend_progress_when_the_device_has_no_local_progress', async () => {
    const held = () => fit(fitLevel('fit-01', 3, 10, 8000), fitLevel('fit-02', 1, 40, 20000));

    const api = await signedIn().givenTheBackendKeeps(held()).whenTheProgressSyncs();

    api.thenItSucceedsWith(undefined).thenTheProgressOfTheAccountIs(held());
  });

  // SYN-02 (DS-12): each side holds the better result of one level, and both better ones stay.
  it('should_keep_the_best_result_when_both_sides_hold_a_level', async () => {
    const here = fitLevel('fit-01', 3, 10, 8000);
    const there = fitLevel('fit-02', 3, 8, 4000);

    const api = await signedIn()
      .givenTheProgressOfTheAccount(fit(here, fitLevel('fit-02', 1, 40, 20000)))
      .givenTheBackendKeeps(fit(fitLevel('fit-01', 2, 12, 9000), there))
      .whenTheProgressSyncs();

    api.thenItSucceedsWith(undefined).thenTheProgressOfTheAccountIs(fit(here, there));
  });

  // The token lives 24 hours and has no refresh. A 401 gives `session-expired`, and the screen asks
  // the player to sign in. The local progress stays. `SessionAspect` clears the session (#481).
  describe.each([
    { code: FailureCode.sessionExpired, message: 'POST /v1/progress answered 401.' },
    { code: FailureCode.backendUnreachable, message: 'POST /v1/progress got no answer.' },
  ] as const)('with a backend that fails with $code', ({ code, message }) => {
    const failing = () =>
      signedIn().givenTheProgressOfTheAccount(local()).givenTheBackendFails(code, message);

    it('should_give_the_failure_of_the_backend_when_the_sync_fails', async () => {
      const api = await failing().whenTheProgressSyncs();

      api.thenItFailsWith(code).thenTheFailureMessageIs(message).thenTheCauseIsTheThrownValue();
    });

    it('should_keep_the_session_when_the_sync_fails', async () => {
      const api = await failing().whenTheProgressSyncs();

      api.thenTheSessionIsKept(ADA);
    });

    it('should_keep_the_local_progress_when_the_sync_fails', async () => {
      const api = await failing().whenTheProgressSyncs();

      api.thenTheProgressOfTheAccountIs(local());
    });
  });

  // For example a 400 of a level that the backend does not hold (`unknown-level`).
  it('should_keep_the_local_progress_and_give_sync_failed_when_the_gateway_fails_another_way', async () => {
    const api = await signedIn()
      .givenTheProgressOfTheAccount(local())
      .givenTheGatewayThrows('POST /v1/progress answered 400.')
      .whenTheProgressSyncs();

    api
      .thenItFailsWith(FailureCode.syncFailed)
      .thenTheCauseIsTheThrownValue()
      .thenTheProgressOfTheAccountIs(local());
  });

  it('should_keep_the_anonymous_progress_and_give_sync_failed_when_the_merged_progress_cannot_be_saved', async () => {
    const api = await signedIn()
      .givenAProgressPlayedWithNoAccount(fit(fitLevel('fit-01', 3, 10, 5000)))
      .givenASaveThatFails()
      .whenTheProgressSyncs();

    api
      .thenItFailsWith(FailureCode.syncFailed)
      .thenTheProgressPlayedWithNoAccountStays()
      .thenNothingIsSent();
  });
});

// Issue #496: the answer of the backend comes from outside the app. `SyncProgress` runs over the
// real `ApiProgressGateway` and a double of the transport `ProgressApi`. An answer whose game id
// breaks the rule of `GameId` gives `sync-failed` with the text of the check, and the local
// progress stays as it was.
describe('SyncProgress with a backend answer that breaks the game id', () => {
  it.each([
    { gameId: ' ', message: 'A game id cannot be empty.' },
    { gameId: 'Hexa Fit', message: 'The game id "Hexa Fit" is not a lowercase kebab-case slug.' },
  ])(
    'should_give_sync_failed_and_keep_the_local_progress_when_the_answer_names_a_broken_game_id',
    async ({ gameId, message }) => {
      const api = await new SyncProgressBackendTestingApi()
        .givenASignedInDevice(ADA)
        .givenTheProgressOfTheAccount(local())
        .givenTheBackendAnswersTheGameId(gameId)
        .whenTheProgressSyncs(GameIdMother.fit());

      api
        .thenItFailsWith(FailureCode.syncFailed)
        .thenTheFailureMessageIs(message)
        .thenTheDeviceKeepsTheProgress(local());
    },
  );
});
