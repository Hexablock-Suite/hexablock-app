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

  it('should_send_the_local_progress_with_the_session_and_keep_the_merged_answer_when_a_player_signed_in', async () => {
    // The backend keeps a better fit-01 from another device and a result of fit-02.
    const better = fitLevel('fit-01', 3, 10, 8000);
    const other = fitLevel('fit-02', 1, 40, 20000);

    const api = await signedIn()
      .givenTheProgressOfTheAccount(local())
      .givenTheBackendKeeps(fit(better, other))
      .whenTheProgressSyncs();

    api
      .thenItSucceedsWith(undefined)
      .thenOneProgressIsSent()
      .thenItIsSentWithTheSession(ADA)
      .thenTheLoadAndTheUpdateAreForThePlayerOf(ADA)
      .thenTheSentProgressIs(local())
      .thenTheProgressOfTheAccountKeeps(better, other)
      .thenTheProgressOfTheAccountHasLevels(2);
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
  it('should_keep_that_result_on_the_device_when_the_sync_succeeds', async () => {
    const both = () => fit(fitLevel('fit-01', 2, 12), fitLevel('fit-02', 3, 8, 4000));

    const api = await signedIn()
      .givenTheProgressOfTheAccount(both())
      .givenTheBackendKeeps(fit(fitLevel('fit-02', 3, 8, 4000)))
      .whenTheProgressSyncs();

    api.thenItSucceedsWith(undefined).thenTheProgressOfTheAccountIs(both());
  });

  // D27: the progress played with no account merges into the first account that signs in.
  it('should_merge_the_anonymous_progress_into_the_account_and_forget_it_when_the_player_signed_in', async () => {
    const merged = fit(fitLevel('fit-01', 3, 10, 5000), fitLevel('fit-02', 2, 20, 7000));

    const api = await signedIn()
      .givenTheProgressOfTheAccount(fit(fitLevel('fit-01', 1, 30, 9000)))
      .givenAProgressPlayedWithNoAccount(
        fit(fitLevel('fit-01', 3, 10, 5000), fitLevel('fit-02', 2, 20, 7000)),
      )
      .whenTheProgressSyncs();

    api
      .thenItSucceeds()
      .thenTheSentProgressIs(merged)
      .thenTheProgressOfTheAccountIs(merged)
      .thenTheProgressPlayedWithNoAccountIsForgotten();
  });

  it('should_merge_the_anonymous_progress_into_a_new_progress_when_the_account_has_no_local_progress', async () => {
    const played = () => fit(fitLevel('fit-01', 3, 10, 5000));

    const api = await signedIn().givenAProgressPlayedWithNoAccount(played()).whenTheProgressSyncs();

    api
      .thenTheProgressOfTheAccountIs(played())
      .thenOneProgressIsSent()
      .thenTheProgressPlayedWithNoAccountIsForgotten();
  });

  it('should_send_nothing_when_the_game_has_no_local_progress', async () => {
    const api = await signedIn().whenTheProgressSyncs();

    api.thenItSucceedsWith(undefined).thenNothingIsSent().thenTheAccountHasNoProgress();
  });

  // The token lives 24 hours and has no refresh. A 401 gives `session-expired`, and the screen asks
  // the player to sign in. The local progress stays. `SessionAspect` clears the session (#481).
  it('should_keep_the_session_and_the_local_progress_and_give_session_expired_when_the_backend_refuses_the_token', async () => {
    const api = await signedIn()
      .givenTheProgressOfTheAccount(local())
      .givenTheBackendFails(FailureCode.sessionExpired, 'POST /v1/progress answered 401.')
      .whenTheProgressSyncs();

    api
      .thenItFailsWith(FailureCode.sessionExpired)
      .thenTheFailureMessageIs('POST /v1/progress answered 401.')
      .thenTheCauseIsTheThrownValue()
      .thenTheSessionIsKept(ADA)
      .thenTheProgressOfTheAccountIs(local());
  });

  it('should_keep_the_local_progress_and_the_session_and_give_backend_unreachable_when_the_backend_gives_no_answer', async () => {
    const api = await signedIn()
      .givenTheProgressOfTheAccount(local())
      .givenTheBackendFails(FailureCode.backendUnreachable, 'POST /v1/progress got no answer.')
      .whenTheProgressSyncs();

    api
      .thenItFailsWith(FailureCode.backendUnreachable)
      .thenTheSessionIsKept(ADA)
      .thenTheProgressOfTheAccountIs(local());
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
