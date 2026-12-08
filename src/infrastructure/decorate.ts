import { SessionAspect, type SessionNeed } from '../application/aspects/session-aspect';
import type { SessionStore } from '../application/ports/session-store';
import type { UseCase } from '../application/use-case';

// Builds one aspect around the use case that it gets.
export type Aspect<TRequest, TResponse> = (
  inner: UseCase<TRequest, TResponse>,
) => UseCase<TRequest, TResponse>;

// Gives a use case of the root its aspects. `name` names the use case in the log, and `aspects`
// are the inner aspects of this use case.
export type Decorate = <TRequest, TResponse>(
  useCase: UseCase<TRequest, TResponse>,
  name: string,
  aspects?: readonly Aspect<TRequest, TResponse>[],
) => UseCase<TRequest, TResponse>;

// The `SessionAspect` of a use case over the one session store `sessions` of the root (#481).
// `required` rejects a call with no session. Both needs clear a session that the backend refuses.
export function sessionAspect(sessions: SessionStore, need: SessionNeed) {
  return <TRequest, TResponse>(inner: UseCase<TRequest, TResponse>): UseCase<TRequest, TResponse> =>
    new SessionAspect(inner, sessions, need);
}
