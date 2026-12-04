import type { SessionStore } from '../ports/session-store';
import { caughtError, FailureCode, Result } from '../result';
import type { UseCase } from '../use-case';

// Signs the player out (APP-FR-12, #462, OWN-03). The `SessionStore` port forgets the session and
// the owner of the progress, so later play is anonymous and does not go to that account. It touches
// no progress: the progress of the account stays under its user key and shows again at the next
// sign-in (D27). A store that refuses gives `sign-out-failed`, and the player stays signed in.
// No exception leaves `execute()` (decision 28).
export class SignOut implements UseCase<void, void> {
  constructor(private readonly session: SessionStore) {}

  async execute(): Promise<Result<void>> {
    try {
      await this.session.signOut();
      return Result.success(undefined);
    } catch (thrown) {
      return Result.failure(caughtError(FailureCode.signOutFailed, thrown));
    }
  }
}
