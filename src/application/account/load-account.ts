import type { Session } from '../ports/session';
import type { SessionStore } from '../ports/session-store';
import { caughtError, FailureCode, Result } from '../result';
import type { UseCase } from '../use-case';

// Reads the account state of the device (APP-FR-12, #462): the kept session of the signed-in
// player, or `undefined` when no player is signed in. It reads the `SessionStore` port only, so it
// sends no request. A session kept before #462 has no username. A store that cannot be read gives
// `load-failed`. No exception leaves `execute()` (decision 28).
export class LoadAccount implements UseCase<void, Session | undefined> {
  constructor(private readonly session: SessionStore) {}

  async execute(): Promise<Result<Session | undefined>> {
    try {
      return Result.success(await this.session.read());
    } catch (thrown) {
      return Result.failure(caughtError(FailureCode.loadFailed, thrown));
    }
  }
}
