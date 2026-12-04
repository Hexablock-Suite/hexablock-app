import { ApiFailure } from '../../../src/adapters/api/api-failure';

// The failure of a transport double (issue #495): a call with the status `status`, or a call with
// no answer when there is no status.
export function apiFailureOf(status: number | undefined): ApiFailure {
  const text = status === undefined ? 'The call got no answer.' : `The call answered ${status}.`;
  return new ApiFailure(status, text);
}
