import type { AccountGateway } from '../ports/account-gateway';
import { keptSession } from './kept-session';
import type { Credentials } from '../ports/credentials';
import { FailureCode, type Result } from '../result';
import type { AnonymousAdoption } from '../progress/anonymous-adoption';
import type { SessionStore } from '../ports/session-store';
import type { UseCase } from '../use-case';
import { signedInWith, type SignInSync, type SignedIn } from './signed-in';

// Signs the player in (APP-FR-12, docs/architecture/flows.md use case 5, view 3.4).
// It asks the `AccountGateway` port for the session of the credentials and keeps it through
// the `SessionStore` port, so the next requests send its token (D27). With `adoption`, it merges
// the progress played with no account into the previous owner of the device first, when one exists,
// and else into the progress of the user (#46, MRG-05).
// The answer holds the session and the pending sync of each game of `sync` (#518, SYN-08).
// The presenter shows the signed-in player first and runs the sync after it.
// A refused sign-in gives the code of the `AccountFailure` of the gateway, such as
// `wrong-credentials`, and keeps the session that the store held. Any other failure gives
// `login-failed`. A failed merge into the new user does not fail the sign-in: the answer holds the
// session and lists each failed merge in `failedDeliveries` (#473, ACC-04). The saved games played
// with no account move with the progress (SAV-17, #532).
// No exception leaves `execute()` (decision 28).
export class Login implements UseCase<Credentials, SignedIn> {
  constructor(
    private readonly accounts: AccountGateway,
    private readonly session: SessionStore,
    private readonly adoption?: AnonymousAdoption,
    private readonly sync?: SignInSync,
  ) {}

  async execute(request: Credentials): Promise<Result<SignedIn>> {
    const kept = await keptSession(
      () => this.accounts.login(request),
      this.session,
      FailureCode.loginFailed,
      this.adoption,
    );
    return signedInWith(kept, this.sync);
  }
}
