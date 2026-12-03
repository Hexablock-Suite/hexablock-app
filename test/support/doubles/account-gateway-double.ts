import type { AccountGateway } from '../../../src/application/ports/account-gateway';
import type { Credentials } from '../../../src/application/ports/credentials';
import type { Session } from '../../../src/application/ports/session';
import { SessionMother } from '../mothers/session-mother';

// A double of the `AccountGateway` port (issue #495). It records each call. It gives the session
// of Ada, or the given session. After `failWith()`, it rejects.
export class AccountGatewayDouble implements AccountGateway {
  private readonly asked: string[] = [];
  private session: Session = SessionMother.ada();
  private failure: { thrown: unknown } | undefined;

  signInAs(session: Session): void {
    this.session = session;
  }

  failWith(thrown: unknown): void {
    this.failure = { thrown };
  }

  register(credentials: Credentials): Promise<Session> {
    return this.answer(`register ${credentials.username}`);
  }

  login(credentials: Credentials): Promise<Session> {
    return this.answer(`login ${credentials.username}`);
  }

  calls(): readonly string[] {
    return this.asked;
  }

  private answer(call: string): Promise<Session> {
    this.asked.push(call);
    return this.failure === undefined
      ? Promise.resolve(this.session)
      : Promise.reject(this.failure.thrown);
  }
}
