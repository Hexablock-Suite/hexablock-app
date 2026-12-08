import { type AccountUseCases } from '../adapters/account-presenter';
import type { AccountApi } from '../adapters/api/account-api';
import { ApiAccountGateway } from '../adapters/api/api-account-gateway';
import { ApiDtoMapper } from '../adapters/api/api-dto-mapper';
import { LoadAccount } from '../application/account/load-account';
import { Login } from '../application/account/login';
import { Register } from '../application/account/register';
import type { SessionStore } from '../application/ports/session-store';
import { AnonymousAdoption } from '../application/progress/anonymous-adoption';
import { SignOut } from '../application/account/sign-out';
import type { SignInSync } from '../application/account/signed-in';
import type { Decorate } from './decorate';

// `Register` and `Login` over one gateway of the transport `api` with `mapper` and the one session
// store `session` of the root, and `LoadAccount` and `SignOut` over that store, each through
// `decorate` (#45, #462). The four use cases share the store, so the app keeps one session. With
// `adoption`, each sign-in merges the anonymous progress of every game into the progress of the user
// (#46). With `sync`, each answer holds the pending sync of every game (#518).
export function buildAccountUseCases(
  api: AccountApi,
  session: SessionStore,
  mapper: ApiDtoMapper,
  decorate: Decorate,
  adoption: AnonymousAdoption | undefined,
  sync: SignInSync | undefined,
): AccountUseCases {
  const accounts = new ApiAccountGateway(api, mapper);
  return {
    register: decorate(new Register(accounts, session, adoption, sync), 'Register'),
    login: decorate(new Login(accounts, session, adoption, sync), 'Login'),
    loadAccount: decorate(new LoadAccount(session), 'LoadAccount'),
    signOut: decorate(new SignOut(session), 'SignOut'),
  };
}
