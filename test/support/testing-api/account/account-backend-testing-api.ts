import { ApiAccountGateway } from '../../../../src/adapters/api/api-account-gateway';
import { ApiDtoMapper } from '../../../../src/adapters/api/api-dto-mapper';
import { SessionManager } from '../../../../src/adapters/session-manager';
import type { SignedIn } from '../../../../src/application/account/signed-in';
import type { Session } from '../../../../src/application/ports/session';
import { InMemorySecretStore } from '../../adapters/in-memory-secret-store';
import { apiFailureOf } from '../../doubles/api-failure-of';
import { AccountApiDouble, type AccountCall } from '../../doubles/account-api-double';
import { SessionMother } from '../../mothers/session-mother';
import { TestingApi } from '../testing-api';
import { accountUseCasesOver, type AccountAction } from '../wiring/account-wiring';

export type { AccountCall };

// The Testing API of `Login` and `Register` over the real `ApiAccountGateway`, `ApiDtoMapper`
// and `SessionManager` (issues #495, #579 and #581). Only the transport of the backend and the
// secure storage are doubles.
export class AccountBackendTestingApi extends TestingApi<SignedIn> {
  private readonly api = new AccountApiDouble();
  private readonly sessions = new SessionManager(new InMemorySecretStore());
  private readonly useCases = accountUseCasesOver(
    new ApiAccountGateway(this.api, new ApiDtoMapper()),
    this.sessions,
  );
  private kept: Session | undefined;

  givenTheBackendAnswers(token: string, userId: string): this {
    this.api.answerWith(token, userId);
    return this;
  }

  // The call `call` gets the status `status`, or no answer when there is no status.
  givenTheCallFails(call: AccountCall, status: number | undefined): this {
    this.api.refuse(call, apiFailureOf(status));
    return this;
  }

  whenThePlayerSignsUp(): Promise<this> {
    return this.asking('Register');
  }

  whenThePlayerLogsIn(): Promise<this> {
    return this.asking('Login');
  }

  // The use case that reaches `call`: a sign-up for `sign-up`, and a sign-in for each other call.
  whenThePlayerReachesTheCall(call: AccountCall): Promise<this> {
    return call === 'sign-up' ? this.whenThePlayerSignsUp() : this.whenThePlayerLogsIn();
  }

  protected override async observe(): Promise<void> {
    this.kept = await this.sessions.read();
  }

  thenTheCallsAre(...calls: AccountCall[]): this {
    expect(this.api.calls()).toEqual(calls);
    return this;
  }

  thenNoSessionIsKept(): this {
    expect(this.kept).toBeUndefined();
    return this;
  }

  private asking(action: AccountAction): Promise<this> {
    return this.act(() => this.useCases[action].execute(SessionMother.credentials()));
  }
}
