import { AccountFailure } from '../ports/account-gateway';
import type { AnonymousAdoption } from '../progress/anonymous-adoption';
import { ProgressOwner } from '../ports/progress-owner';
import type { Session } from '../ports/session';
import type { SessionStore } from '../ports/session-store';
import { caughtError, FailureCode, Result, UseCaseError } from '../result';

// The answer of `keptSession()`: the session that the store keeps. `failedDeliveries` exists only
// when a merge into the new user failed. It holds one `save-failed` error for each failed merge
// (#473) and each failed move of a saved game (#532), as `MoveResult.failedDeliveries` does (#342).
export interface KeptSession {
  readonly session: Session;
  readonly failedDeliveries?: readonly UseCaseError[];
}

// The answer of `Register` and `Login` (APP-FR-12, view 3.4). `ask` asks the gateway for the
// session, and `session` keeps it, so its user becomes the owner of the progress (#46).
// With `adoption`, the anonymous progress and the anonymous achievement counters of each game merge
// locally (ACH-11, #467) and before any request of the
// sync (D27, classes.md decision 66). `AnonymousAdoption` holds the merge (#565): this function
// only picks the moment. The order is fixed (MRG-05, #476): the previous owner first, then the new
// session, then the new owner.
// The previous owner is the owner that the store holds before the new session. When one exists,
// the anonymous progress goes to it, so another account never gets it. A kept session that the store
// cannot parse throws a `SyntaxError` or a `RangeError`, and it counts as no owner, because no later
// read can parse it. A failed read of the store fails the sign-in, because the next read can work
// and find the previous owner (as `readableOwner()` does, SAV-15). With no previous owner, the
// anonymous progress goes to the new user. The repository forgets the anonymous progress of a game
// only after it saves the merged progress.
// An `AccountFailure` gives its own code. Any other thrown value, from the gateway, from the store
// or from the previous owner, gives `failed`, the code of the use case. A failure of the gateway
// keeps no session. A rejected `write()` of the new session gives `session-not-kept` (#464): the
// credentials work and the device did not keep the session. After a sign-up the account exists, so
// the player must sign in again and never sign up again. A failed merge into the previous owner keeps no new session and keeps the
// anonymous progress. A failed merge into the new user does not fail the sign-in (#473, ACC-04):
// the session stays, the answer is a success, and `failedDeliveries` lists each failed merge. Each
// merge of a game runs in its own `try`, so one failed merge stops no other. The anonymous progress
// of a failed merge stays, and the next sync merges again. The anonymous counters of a failed merge
// stay, and the next sign-in merges them again. The saved games that the player played with no account
// move after the merges, to the previous owner when one exists, and else to the new user (SAV-17,
// #532). A failed move is one more `save-failed` error in `failedDeliveries`, it never fails the
// sign-in, and the anonymous saved game stays. No exception leaves this function (decision 28).
export async function keptSession(
  ask: () => Promise<Session>,
  session: SessionStore,
  failed: FailureCode,
  adoption?: AnonymousAdoption,
): Promise<Result<KeptSession>> {
  try {
    const signedIn = await ask();
    const previous =
      adoption === undefined ? undefined : await mergeIntoPreviousOwner(session, adoption);
    const notKept = await rejectedWrite(session, signedIn);
    if (notKept !== undefined) return Result.failure(notKept);
    const failedDeliveries =
      adoption === undefined ? [] : await adoption.whenASessionOpens(signedIn.owner(), previous);
    return Result.success({
      session: signedIn,
      ...(failedDeliveries.length === 0
        ? {}
        : { failedDeliveries: Object.freeze(failedDeliveries) }),
    });
  } catch (thrown) {
    if (thrown instanceof AccountFailure) {
      return Result.failure(new UseCaseError(thrown.code, thrown.message, thrown));
    }
    return Result.failure(caughtError(failed, thrown));
  }
}

// Writes the new session. A rejected write gives a `session-not-kept` error, and a kept session
// gives `undefined`.
async function rejectedWrite(
  session: SessionStore,
  signedIn: Session,
): Promise<UseCaseError | undefined> {
  try {
    await session.write(signedIn);
    return undefined;
  } catch (thrown) {
    return caughtError(FailureCode.sessionNotKept, thrown);
  }
}

// Merges the anonymous progress of each game into the previous owner of the device, when there is
// one, and gives that owner. Only a kept session that cannot be parsed counts as no owner. Any other
// failure rejects.
async function mergeIntoPreviousOwner(
  session: SessionStore,
  adoption: AnonymousAdoption,
): Promise<ProgressOwner | undefined> {
  const userId = await session.owner().catch(unlessUnparsed);
  if (userId === undefined) return undefined;
  const previous = ProgressOwner.of(userId);
  await adoption.intoThePreviousOwner(previous);
  return previous;
}

// Gives no owner for a kept session that cannot be parsed, and rethrows any other failure.
function unlessUnparsed(error: unknown): undefined {
  if (error instanceof SyntaxError || error instanceof RangeError) return undefined;
  throw error;
}
