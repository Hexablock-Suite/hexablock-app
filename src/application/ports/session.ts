import { ProgressOwner } from './progress-owner';

// The session of a signed-in player (APP-FR-12, view 3.4). It is immutable: the object is frozen.
// `token` is the bearer token that the backend gave at sign-in. A request that needs an account
// sends it (D27). `userId` is the id of the account of the token. `username` is the name that the
// player typed at sign-in, so the app shows it with no request (#462). It is optional: a session
// that an app before #462 kept has none.
// The three fields are private (issue #520). A use case asks the session for the owner of the
// progress with `owner()`. An adapter of the edge receives the fields with `deliverTo()`
// (rule R-no-delivery-call).
// A blank token, user id or username throws a `RangeError`.
export class Session {
  constructor(
    private readonly token: string,
    private readonly userId: string,
    private readonly username?: string,
  ) {
    if (token.trim() === '') throw new RangeError('A session needs a token.');
    if (userId.trim() === '') throw new RangeError('A session needs a user id.');
    if (username?.trim() === '') throw new RangeError('A session takes no blank username.');
    Object.freeze(this);
  }

  // The owner of the progress of the account of this session (classes.md decision 66).
  owner(): ProgressOwner {
    return ProgressOwner.of(this.userId);
  }

  // True when `other` has the same token, user id and username. A store compares the session that
  // it holds with the session that the backend refused (#479).
  equals(other: Session): boolean {
    return (
      this.token === other.token && this.userId === other.userId && this.username === other.username
    );
  }

  // Gives the token, the user id and the username to an adapter of the edge. No code of
  // `src/domain/` or `src/application/` calls it (rule R-no-delivery-call).
  deliverTo(receiver: SessionReceiver): void {
    receiver.receive(this.token, this.userId, this.username);
  }
}

// The receiver of the three fields of a `Session`: an adapter of the edge implements it.
export interface SessionReceiver {
  receive(token: string, userId: string, username: string | undefined): void;
}
