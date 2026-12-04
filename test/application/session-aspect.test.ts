/** @jest-environment node */
import type { SessionNeed } from '../../src/application/aspects/session-aspect';
import { FailureCode } from '../../src/application/result';
import { LeaderboardMother } from '../support/mothers/leaderboard-mother';
import { ProgressMother } from '../support/mothers/progress-mother';
import { SessionMother } from '../support/mothers/session-mother';
import { SessionAspectTestingApi } from '../support/testing-api/session/session-aspect-testing-api';

// Issue #481: `SessionAspect` requires a session before a use case that needs one, and it clears
// the session when the backend refuses the token. The app does not authorize: the backend checks
// the token. The leaderboards require a session, and `SyncProgress` does not. Each case enters
// through the aspect around one of these use cases (issue #495).

const ADA = SessionMother.ada();
const WON = ProgressMother.fit(ProgressMother.fitLevel('fit-01', 2, 12, 9000));

describe('SessionAspect', () => {
  it('should_answer_sign_in_required_when_a_board_is_read_with_no_session', async () => {
    const api = await new SessionAspectTestingApi().givenNoSession().whenTheGlobalBoardIsRead();

    api.thenItFailsWith(FailureCode.signInRequired).thenNoBoardWasAsked().thenNoTokenIsStored();
  });

  it('should_give_the_result_of_the_use_case_when_a_session_is_required_and_a_player_signed_in', async () => {
    const api = await new SessionAspectTestingApi()
      .givenASignedInPlayer(ADA)
      .whenTheGlobalBoardIsRead();

    api
      .thenItSucceedsWith(LeaderboardMother.highScores())
      .thenTheBoardCallsAre('global token-of-ada hexa-lines')
      .thenTheStoredSessionIs(ADA);
  });

  it('should_succeed_and_send_nothing_when_the_progress_syncs_with_no_session', async () => {
    const api = await new SessionAspectTestingApi()
      .givenNoSession()
      .givenAProgressPlayedWithNoAccount(WON)
      .whenTheProgressSyncs();

    api
      .thenItSucceedsWith(undefined)
      .thenNothingWasSent()
      .thenTheProgressPlayedWithNoAccountStays();
  });

  it.each<SessionNeed>(['required', 'optional'])(
    'should_forget_the_token_and_keep_the_owner_when_the_backend_refuses_it',
    async (need) => {
      const api = await new SessionAspectTestingApi()
        .givenASignedInPlayer(ADA)
        .givenTheLocalProgressOfThePlayer(ADA, WON)
        .givenTheBackendRefusesTheToken()
        .whenAUseCaseWithTheNeedRuns(need);

      api
        .thenItFailsWith(FailureCode.sessionExpired)
        .thenNoTokenIsStored()
        .thenTheOwnerIsThePlayerOf(ADA);
    },
  );

  it.each<SessionNeed>(['required', 'optional'])(
    'should_keep_the_session_when_the_use_case_fails_with_another_code',
    async (need) => {
      const api = await new SessionAspectTestingApi()
        .givenASignedInPlayer(ADA)
        .givenTheLocalProgressOfThePlayer(ADA, WON)
        .givenTheBackendGivesNoAnswer()
        .whenAUseCaseWithTheNeedRuns(need);

      api.thenItFailsWith(FailureCode.backendUnreachable).thenTheStoredSessionIs(ADA);
    },
  );

  // The token stays. The backend refuses it again at the next request.
  it('should_keep_session_expired_when_the_clear_of_the_session_throws', async () => {
    const api = await new SessionAspectTestingApi()
      .givenASignedInPlayer(ADA)
      .givenTheLocalProgressOfThePlayer(ADA, WON)
      .givenASessionStoreThatCannotForgetTheToken()
      .givenTheBackendRefusesTheToken()
      .whenTheProgressSyncs();

    api.thenItFailsWith(FailureCode.sessionExpired).thenTheStoredSessionIs(ADA);
  });

  // The aspect cannot tell whether a player signed in, so the use case reads the session again
  // and gives its own failure.
  it('should_give_the_result_of_the_use_case_when_a_session_is_required_and_the_session_cannot_be_read', async () => {
    const api = await new SessionAspectTestingApi()
      .givenASignedInPlayer(ADA)
      .givenASessionStoreThatCannotBeRead()
      .whenTheGlobalBoardIsRead();

    api.thenItFailsWith(FailureCode.leaderboardFailed).thenNoBoardWasAsked();
  });
});
