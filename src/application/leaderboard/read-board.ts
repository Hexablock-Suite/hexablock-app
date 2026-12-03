import { LeaderboardFailure } from '../ports/leaderboard-gateway';
import type { Leaderboard } from '../ports/leaderboard';
import type { Session } from '../ports/session';
import type { SessionStore } from '../ports/session-store';
import { caughtError, FailureCode, Result, UseCaseError } from '../result';

// The text of the failure of a read with no session.
const NO_SESSION = 'The session is gone before the read of the board.';

// The read of both leaderboard use cases (#47, #517). The backend guards both routes with a token,
// so the function reads the session once for that token. Then it reads the board through `read`
// with that session. `SessionAspect` is the only owner of the rule «a leaderboard needs a session»
// (LEA-01, classes.md decision 69). It rejects a call with no session before this function runs,
// and it clears a refused session. So this function never clears the session.
// An empty session here has no rule of its own: it gives `leaderboard-failed` and calls no backend.
// That covers a session that disappears between the read of the aspect and this read.
// A `LeaderboardFailure` gives its code, `session-expired` for a refused token among them.
// A session that cannot be read and any other thrown value give `leaderboard-failed`.
// No exception leaves the function (decision 28).
export async function readBoard(
  sessions: SessionStore,
  read: (session: Session) => Promise<Leaderboard>,
): Promise<Result<Leaderboard>> {
  let session: Session | undefined;
  try {
    session = await sessions.read();
  } catch (thrown) {
    return Result.failure(caughtError(FailureCode.leaderboardFailed, thrown));
  }
  if (session === undefined) {
    return Result.failure(new UseCaseError(FailureCode.leaderboardFailed, NO_SESSION));
  }
  try {
    return Result.success(await read(session));
  } catch (thrown) {
    return failureOf(thrown);
  }
}

// The failure of a thrown value.
function failureOf(thrown: unknown): Result<Leaderboard> {
  if (!(thrown instanceof LeaderboardFailure)) {
    return Result.failure(caughtError(FailureCode.leaderboardFailed, thrown));
  }
  return Result.failure(new UseCaseError(thrown.code, thrown.message, thrown));
}
