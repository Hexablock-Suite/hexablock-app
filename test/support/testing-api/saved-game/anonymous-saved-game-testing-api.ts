import { SessionManager } from '../../../../src/adapters/session-manager';
import { Session } from '../../../../src/application/ports/session';
import { FailureCode } from '../../../../src/application/result';
import type { TopologyId } from '../../../../src/domain/shared/topology-id';
import { SessionMother } from '../../mothers/session-mother';
import { ContinueSavedGameTestingApi } from './continue-saved-game-testing-api';
import { savedGameKeyOf } from './saved-game-testing-api';

// The Testing API of the saved game that a sign-in moves from the anonymous owner to an account
// (issue #532, SAV-17). It runs the real composition root, as `SavedGameTestingApi` does, and
// signs the player in or up through the presenter of the account. Only the stores, the fetch of
// the backend, the clock and the logger are doubles.
export class AnonymousSavedGameTestingApi extends ContinueSavedGameTestingApi {
  // --- Given

  // The device keeps the session of `session` before the sign-in, so its user is the previous owner.
  givenAKeptSessionOf(session: Session): this {
    return this.arrange(() => new SessionManager(this.secrets).write(session));
  }

  // --- When

  async whenThePlayerSignsUp(): Promise<this> {
    await this.arranged();
    await this.root.accountPresenter().onRegister(SessionMother.credentials());
    return this;
  }

  // --- Then

  thenTheSavedGameTextOfAdaIsAt(figure: TopologyId, text: string | undefined): this {
    expect(this.store.saved(savedGameKeyOf(this.gameId, figure, SessionMother.adaId()))).toBe(text);
    return this;
  }

  thenTheSavedGameTextOfGraceIs(text: string | undefined): this {
    const key = savedGameKeyOf(this.gameId, this.figure, SessionMother.graceId());
    expect(this.store.saved(key)).toBe(text);
    return this;
  }

  async thenTheKeptSessionIsOfAda(): Promise<this> {
    const typed = SessionMother.credentials().username;
    expect(await new SessionManager(this.secrets).read()).toEqual(
      new Session('token-of-ada', SessionMother.adaId(), typed),
    );
    return this;
  }

  // The sync of the sign-in reached the backend, and no request of it carries a score.
  thenNoSyncRequestCarriesAScore(): this {
    const sent = this.sentHighScores();
    expect(sent.length).toBeGreaterThan(0);
    expect(sent.every((score) => score === undefined)).toBe(true);
    return this;
  }

  // The log of `Login` or `Register` lists one `save-failed` error for each failed move
  // (ACC-04, SAV-17).
  thenTheLogKeepsTheFailedMoves(useCase: 'Login' | 'Register', count: number): this {
    const entry = this.log.entries.filter((candidate) => candidate.useCase === useCase).at(-1);
    expect(entry?.outcome).toBe('success');
    expect(entry?.failedDeliveries?.map(({ code }) => code)).toEqual(
      Array.from({ length: count }, () => FailureCode.saveFailed),
    );
    return this;
  }
}
