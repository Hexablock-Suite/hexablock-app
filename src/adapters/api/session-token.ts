import type { Session } from '../../application/ports/session';
import { onlyValue } from '../delivered';

// The bearer token of `session`, for a request that needs an account (issue #520).
// The session keeps the token private and gives it to this adapter of the edge with
// `deliverTo()` (rule R-no-delivery-call).
export function tokenOf(session: Session): string {
  return onlyValue<string>((keep) => session.deliverTo({ receive: (token) => keep(token) }));
}
