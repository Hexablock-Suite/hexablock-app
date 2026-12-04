import { LoadAccount } from '../../../../src/application/account/load-account';
import { Login } from '../../../../src/application/account/login';
import { Register } from '../../../../src/application/account/register';
import { SignOut } from '../../../../src/application/account/sign-out';
import type { SignInSync } from '../../../../src/application/account/signed-in';
import type { AccountGateway } from '../../../../src/application/ports/account-gateway';
import type { AnonymousMerge } from '../../../../src/application/ports/anonymous-progress';
import type { SessionStore } from '../../../../src/application/ports/session-store';

// The one place of test/ that constructs the use cases of the account (issue #495).

export type AccountAction = 'Login' | 'Register';

export function accountUseCasesOver(
  accounts: AccountGateway,
  sessions: SessionStore,
  merge?: AnonymousMerge,
  sync?: SignInSync,
) {
  return {
    Login: new Login(accounts, sessions, merge, sync),
    Register: new Register(accounts, sessions, merge, sync),
  };
}

export function accountStateUseCasesOver(sessions: SessionStore) {
  return { loadAccount: new LoadAccount(sessions), signOut: new SignOut(sessions) };
}
