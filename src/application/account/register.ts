import type { AccountGateway } from '../ports/account-gateway';
import { keptSession } from './kept-session';
import type { Credentials } from '../ports/credentials';
import { FailureCode, type Result } from '../result';
import type { AnonymousAdoption } from '../progress/anonymous-adoption';
import type { SessionStore } from '../ports/session-store';
import type { UseCase } from '../use-case';
import { signedInWith, type SignInSync, type SignedIn } from './signed-in';

// Signs the player up (APP-FR-12, view 3.4). It follows the path of `Login` (flows.md use case 5):
// it asks the `AccountGateway` port to create the account and to sign it in, and it keeps the
// session through the `SessionStore` port. With `adoption`, it merges the progress played with no
// account into the previous owner of the device first, when one exists, and else into the progress
// of the user (#46, MRG-05).
// The answer holds the session and the pending sync of each game of `sync` (#518, SYN-08), as
// the answer of `Login` does.
// A refused sign-up gives the code of the `AccountFailure` of the gateway, such as
// `username-taken`, and keeps the session that the store held. Any other failure gives
// `register-failed`. A failed merge into the new user does not fail the sign-up: the answer holds
// the session and lists each failed merge in `failedDeliveries` (#473, ACC-04). The saved games
// played with no account move with the progress (SAV-17, #532).
// No exception leaves `execute()` (decision 28).
export class Register implements UseCase<Credentials, SignedIn> {
  constructor(
    private readonly accounts: AccountGateway,
    private readonly session: SessionStore,
    private readonly adoption?: AnonymousAdoption,
    private readonly sync?: SignInSync,
  ) {}

  async execute(request: Credentials): Promise<Result<SignedIn>> {
    const kept = await keptSession(
      () => this.accounts.register(request),
      this.session,
      FailureCode.registerFailed,
      this.adoption,
    );
    return signedInWith(kept, this.sync);
  }
}
