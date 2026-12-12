/** @jest-environment node */
import { FailureCode } from '../../src/application/result';
import { LeaderboardMother } from '../support/mothers/leaderboard-mother';
import { SessionMother } from '../support/mothers/session-mother';
import {
  LeaderboardTestingApi,
  type Board,
} from '../support/testing-api/leaderboard/leaderboard-testing-api';
import { LeaderboardRootTestingApi } from '../support/testing-api/leaderboard/leaderboard-root-testing-api';

// Issue #47 (APP-FR-14): `GetGlobalLeaderboard` and `GetLevelLeaderboard` read one board of
// hexablock-api through the `LeaderboardGateway` port with the session of the player. Each board
// has its own input port, as hexablock-api#218 decided. The backend ranks the rows (S3-03, DS-4),
// so the use cases keep the rows and their ranks as the gateway gives them.
// Since #481 `SessionAspect` clears the session on a refused token, so these use cases never clear it.

const ADA = SessionMother.ada();
const BOARDS: Board[] = ['global', 'level'];

describe('GetGlobalLeaderboard and GetLevelLeaderboard', () => {
  it('should_give_the_rows_of_the_game_board_with_their_shared_ranks_when_a_signed_in_player_asks_for_it', async () => {
    const api = await new LeaderboardTestingApi()
      .givenASignedInPlayer(ADA)
      .whenTheGlobalBoardIsRead();

    api
      .thenItSucceedsWith(LeaderboardMother.highScores())
      .thenTheBackendCallsAre('global token-of-ada hexa-lines');
  });

  it('should_give_the_rows_of_the_level_board_when_a_signed_in_player_asks_for_it', async () => {
    const api = await new LeaderboardTestingApi()
      .givenASignedInPlayer(ADA)
      .whenTheLevelBoardIsRead();

    api
      .thenItSucceedsWith(LeaderboardMother.level())
      .thenTheBackendCallsAre('level token-of-ada hexa-fit fit-01');
  });

  // #517: `SessionAspect` is the only owner of LEA-01. With no aspect, an empty session is a failed read.
  it.each(BOARDS)(
    'should_fail_with_leaderboard_failed_and_call_no_backend_when_no_player_signed_in',
    async (board) => {
      const api = await new LeaderboardTestingApi().givenNoSession().whenTheBoardIsRead(board);

      api
        .thenItFailsWith(FailureCode.leaderboardFailed)
        .thenNoBackendIsCalled()
        .thenNoSessionIsKept();
    },
  );

  // #481: `SessionAspect` clears the session on a refused token, so the use case keeps it.
  it.each(BOARDS)(
    'should_fail_with_session_expired_and_keep_the_session_when_the_backend_refuses_the_token',
    async (board) => {
      const api = await new LeaderboardTestingApi()
        .givenASignedInPlayer(ADA)
        .givenTheBackendRefusesTheToken()
        .whenTheBoardIsRead(board);

      api
        .thenItFailsWith(FailureCode.sessionExpired)
        .thenTheCauseIsTheValueThatTheGatewayThrew()
        .thenTheSessionIsKept(ADA);
    },
  );

  it('should_fail_with_level_has_no_board_and_keep_the_session_when_the_backend_holds_no_board_of_the_level', async () => {
    const api = await new LeaderboardTestingApi()
      .givenASignedInPlayer(ADA)
      .givenTheBackendHoldsNoBoardOfTheLevel()
      .whenTheLevelBoardIsRead();

    api.thenItFailsWith(FailureCode.levelHasNoBoard).thenTheSessionIsKept(ADA);
  });

  it.each(BOARDS)(
    'should_fail_with_backend_unreachable_and_keep_the_session_when_the_backend_gives_no_answer',
    async (board) => {
      const api = await new LeaderboardTestingApi()
        .givenASignedInPlayer(ADA)
        .givenTheBackendGivesNoAnswer()
        .whenTheBoardIsRead(board);

      api.thenItFailsWith(FailureCode.backendUnreachable).thenTheSessionIsKept(ADA);
    },
  );

  it.each(BOARDS)(
    'should_fail_with_leaderboard_failed_and_keep_the_cause_when_the_gateway_throws_another_value',
    async (board) => {
      const api = await new LeaderboardTestingApi()
        .givenASignedInPlayer(ADA)
        .givenTheGatewayThrowsAnotherValue()
        .whenTheBoardIsRead(board);

      api
        .thenItFailsWith(FailureCode.leaderboardFailed)
        .thenTheCauseIsTheValueThatTheGatewayThrew()
        .thenTheSessionIsKept(ADA);
    },
  );

  it.each(BOARDS)(
    'should_fail_with_leaderboard_failed_and_call_no_backend_when_the_session_cannot_be_read',
    async (board) => {
      const api = await new LeaderboardTestingApi()
        .givenASignedInPlayer(ADA)
        .givenASessionStoreThatCannotBeRead()
        .whenTheBoardIsRead(board);

      api.thenItFailsWith(FailureCode.leaderboardFailed).thenNoBackendIsCalled();
    },
  );
});

// LOG-01 (APP-NFR-11, #344): each call leaves exactly one log entry, also a call that the session
// check rejects. The root decorates each leaderboard with `LoggingAspect` outside `SessionAspect`
// (decision 69), so the one entry of the rejected call reaches the log, and the screen shows the
// sign-in answer of the rejection while no board reaches the backend.
describe('A call that the session check rejects', () => {
  const unsigned = () => new LeaderboardRootTestingApi().givenAnUnsignedDevice();

  it('should_log_one_failure_entry_of_the_rejected_call_when_an_unsigned_player_opens_the_global_board', async () => {
    const api = await unsigned().whenTheGlobalBoardOpens();

    api.thenTheLogHoldsOnlyThe('GetGlobalLeaderboard', 'failure', 'sign-in-required');
  });

  it('should_ask_the_player_to_sign_in_when_an_unsigned_player_opens_the_global_board', async () => {
    const api = await unsigned().whenTheGlobalBoardOpens();

    api.thenTheBoardAsksThePlayerToSignIn();
  });

  it('should_ask_the_backend_for_no_board_when_an_unsigned_player_opens_the_global_board', async () => {
    const api = await unsigned().whenTheGlobalBoardOpens();

    api.thenNoBoardWasAsked();
  });
});
