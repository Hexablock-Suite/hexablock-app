import { ProgressOwner } from './progress-owner';

// The session of a signed-in player (APP-FR-12, view 3.4). It is a value object.
// `token` is the bearer token that the backend gave at sign-in. A request that needs an account
// sends it (D27). `userId` is the id of the account of the token.
// Both fields are private (issue #520). A use case asks the session for the owner of the progress
// with `owner()`. An adapter of the edge receives the token and the user id with `deliverTo()`
// (rule R-no-delivery-call).
// A blank token or a blank user id throws a `RangeError`, because no request can use it.
export class Session {
  constructor(
    private readonly token: string,
    private readonly userId: string,
  ) {
    if (token.trim() === '') throw new RangeError('A session needs a token.');
    if (userId.trim() === '') throw new RangeError('A session needs a user id.');
    Object.freeze(this);
  }

  // The owner of the progress of the account of this session (classes.md decision 66).
  owner(): ProgressOwner {
    return ProgressOwner.of(this.userId);
  }

  // Gives the token and the user id to an adapter of the edge. No code of `src/domain/` or
  // `src/application/` calls it (rule R-no-delivery-call).
  deliverTo(receiver: SessionReceiver): void {
    receiver.receive(this.token, this.userId);
  }
}

// The receiver of the two fields of a `Session`: an adapter of the edge implements it.
export interface SessionReceiver {
  receive(token: string, userId: string): void;
}
