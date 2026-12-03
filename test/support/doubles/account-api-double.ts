import type { AccountApi, CurrentUserDto, TokenDto } from '../../../src/adapters/api/account-api';
import type { ApiFailure } from '../../../src/adapters/api/api-failure';
import { SessionMother } from '../mothers/session-mother';

export type AccountCall = 'sign-up' | 'sign-in' | 'current-user';

// A double of the transport `AccountApi` (issue #495). It records each call. It answers the
// account of Ada, or the given token and user id. A refused call rejects with its failure.
export class AccountApiDouble implements AccountApi {
  private readonly asked: AccountCall[] = [];
  private readonly refusals = new Map<AccountCall, ApiFailure>();
  private token = 'token-of-ada';
  private userId = SessionMother.adaId();

  answerWith(token: string, userId: string): void {
    this.token = token;
    this.userId = userId;
  }

  refuse(call: AccountCall, failure: ApiFailure): void {
    this.refusals.set(call, failure);
  }

  async signUp(): Promise<void> {
    this.record('sign-up');
  }

  async signIn(): Promise<TokenDto> {
    this.record('sign-in');
    return { accessToken: this.token };
  }

  async currentUser(): Promise<CurrentUserDto> {
    this.record('current-user');
    return { userId: this.userId, username: 'ada' } as CurrentUserDto;
  }

  calls(): readonly AccountCall[] {
    return this.asked;
  }

  private record(call: AccountCall): void {
    this.asked.push(call);
    const failure = this.refusals.get(call);
    if (failure !== undefined) throw failure;
  }
}
