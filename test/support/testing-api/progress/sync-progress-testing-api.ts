import {
  SyncFailure,
  type SyncFailureCode,
} from '../../../../src/application/ports/progress-gateway';
import type { Session } from '../../../../src/application/ports/session';
import type { GameProgress } from '../../../../src/domain/progress/game-progress';
import type { ProgressRecord } from '../../../../src/domain/progress/progress-model';
import { userIdOf } from '../../application/session-parts';
import { ProgressGatewayDouble } from '../../doubles/progress-gateway-double';
import { SessionStoreDouble } from '../../doubles/session-store-double';
import { TwoSpacesProgressDouble } from '../../doubles/two-spaces-progress-double';
import { contentOf, sameContent } from '../../engine/progress-content';
import { GameIdMother } from '../../mothers/game-id-mother';
import { TestingApi } from '../testing-api';
import { syncProgressOver } from '../wiring/progress-wiring';

// The Testing API of `SyncProgress` of Hexa Fit over doubles of its ports (issue #495).
export class SyncProgressTestingApi extends TestingApi<void> {
  private readonly sessions = new SessionStoreDouble();
  private readonly spaces = new TwoSpacesProgressDouble();
  private readonly backend = new ProgressGatewayDouble();
  private readonly sync = syncProgressOver({
    sessions: this.sessions,
    progress: this.spaces,
    gateway: this.backend,
  });
  private thrown: unknown;

  givenNoSession(): this {
    return this;
  }

  givenASignedInPlayer(session: Session): this {
    this.sessions.keep(session);
    return this;
  }

  givenTheProgressOfTheAccount(progress: GameProgress): this {
    this.spaces.keepOwn(progress);
    return this;
  }

  givenAProgressPlayedWithNoAccount(progress: GameProgress): this {
    this.spaces.keepAnonymous(progress);
    return this;
  }

  givenASaveThatFails(): this {
    this.spaces.failSaves();
    return this;
  }

  givenTheBackendKeeps(progress: GameProgress): this {
    this.backend.answerWith(progress);
    return this;
  }

  givenTheBackendFails(code: SyncFailureCode, message: string): this {
    return this.throwing(new SyncFailure(code, message));
  }

  givenTheGatewayThrows(message: string): this {
    return this.throwing(new Error(message));
  }

  whenTheProgressSyncs(): Promise<this> {
    return this.act(() => this.sync.execute({ gameId: GameIdMother.fit() }));
  }

  thenNothingIsSent(): this {
    expect(this.backend.sent()).toHaveLength(0);
    return this;
  }

  thenOneProgressIsSent(): this {
    expect(this.backend.sent()).toHaveLength(1);
    return this;
  }

  thenItIsSentWithTheSession(session: Session): this {
    expect(this.backend.sent()[0]?.session).toBe(session);
    return this;
  }

  thenTheSentProgressIs(progress: GameProgress): this {
    expect(sameContent(this.backend.sent()[0]!.progress, progress)).toBe(true);
    return this;
  }

  // Each load and each update of the repository names the account of `session`.
  thenTheLoadAndTheUpdateAreForThePlayerOf(session: Session): this {
    expect(this.spaces.owners()).toEqual([userIdOf(session), userIdOf(session)]);
    return this;
  }

  thenTheProgressOfTheAccountIs(progress: GameProgress): this {
    expect(sameContent(this.spaces.ownProgress()!, progress)).toBe(true);
    return this;
  }

  thenTheProgressOfTheAccountKeeps(...records: ProgressRecord[]): this {
    const kept = this.spaces.ownProgress()!;
    for (const record of records) expect(kept.keeps(record)).toBe(true);
    return this;
  }

  thenTheProgressOfTheAccountHasLevels(count: number): this {
    expect(contentOf(this.spaces.ownProgress()!).levels).toHaveLength(count);
    return this;
  }

  thenTheAccountHasNoProgress(): this {
    expect(this.spaces.ownProgress()).toBeUndefined();
    return this;
  }

  thenTheProgressPlayedWithNoAccountStays(): this {
    expect(this.spaces.anonymousProgress()).toBeDefined();
    return this;
  }

  thenTheProgressPlayedWithNoAccountIsForgotten(): this {
    expect(this.spaces.anonymousProgress()).toBeUndefined();
    return this;
  }

  thenTheCauseIsTheThrownValue(): this {
    expect(this.error().cause).toBe(this.thrown);
    return this;
  }

  thenTheSessionIsKept(session: Session): this {
    expect(this.sessions.keptSession()).toBe(session);
    return this;
  }

  private throwing(thrown: unknown): this {
    this.thrown = thrown;
    this.backend.failWith(thrown);
    return this;
  }
}
