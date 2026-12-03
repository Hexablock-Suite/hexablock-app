import type { ProgressOwner } from '../../../src/application/ports/progress-owner';
import type { Session } from '../../../src/application/ports/session';

// The private parts of a `Session` and of a `ProgressOwner` (issue #520).
// A test double of a port stands at the edge, so it reads them with `deliverTo()`, as an adapter
// does (rule R-no-delivery-call).

// The bearer token of `session`.
export function tokenOf(session: Session): string {
  let token = '';
  session.deliverTo({ receive: (kept) => (token = kept) });
  return token;
}

// The user id of the account of `session`.
export function userIdOf(session: Session): string {
  let userId = '';
  session.deliverTo({ receive: (_token, kept) => (userId = kept) });
  return userId;
}

// The user id of `owner`, or `undefined` for the anonymous owner.
export function userIdOfOwner(owner: ProgressOwner): string | undefined {
  let userId: string | undefined;
  owner.deliverTo({ receive: (kept) => (userId = kept) });
  return userId;
}
