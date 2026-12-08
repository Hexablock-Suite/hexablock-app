import { LocalProgressRepository } from '../../../../src/adapters/local-progress-repository';
import { SessionManager } from '../../../../src/adapters/session-manager';
import { ProgressOwner } from '../../../../src/application/ports/progress-owner';
import type { Session } from '../../../../src/application/ports/session';
import type { GameId } from '../../../../src/domain/shared/game-id';
import { Score } from '../../../../src/domain/shared/score';
import { userIdOf } from '../../application/session-parts';
import { AccountGatewayDouble } from '../../doubles/account-gateway-double';
import { KeyValueStoreDouble, progressKeyOf } from '../../doubles/key-value-store-double';
import { SecretStoreDouble } from '../../doubles/secret-store-double';
import { saveIn } from '../../adapters/saved-progress';
import { GameIdMother } from '../../mothers/game-id-mother';
import { ProgressMother } from '../../mothers/progress-mother';
import { SessionMother } from '../../mothers/session-mother';
import { TestingApi } from '../testing-api';
import { accountUseCasesOver } from '../wiring/account-wiring';
import { adoptionOver, loadProgressOver } from '../wiring/progress-wiring';

// The two games that the device registers in these cases.
const LINES = GameIdMother.lines();
const FIT = GameIdMother.fit();
const GAMES = [LINES, FIT];

// The Testing API of the adoption of the anonymous progress (issue #565, MRG-04). `AnonymousAdoption`,
// `Login` and `LoadProgress` run over the real `LocalProgressRepository` and the real
// `SessionManager`, on stores in memory. Only the stores and the account gateway are doubles. The
// account of the cases is Ada. The score of a game stands for its progress.
export class AnonymousAdoptionTestingApi extends TestingApi<unknown> {
  private readonly store = new KeyValueStoreDouble();
  private readonly sessions = new SessionManager(new SecretStoreDouble());
  private readonly progress = new LocalProgressRepository(this.store, this.sessions);
  private readonly adoption = adoptionOver(this.progress, GAMES);
  private readonly loadProgress = loadProgressOver(this.progress);
  private readonly accounts = accountUseCasesOver(
    new AccountGatewayDouble(),
    this.sessions,
    this.adoption,
  );
  private readonly scores = new Map<GameId, Score | undefined>();

  // A score that the player saved with no account.
  givenAScoreWithNoAccount(gameId: GameId, score: number): this {
    return this.arrange(() => saveIn(this.progress, ProgressMother.scored(score, gameId)));
  }

  // A score that the account of Ada already stores.
  givenAScoreOfTheAccount(gameId: GameId, score: number): this {
    return this.arrange(() =>
      saveIn(this.progress, ProgressMother.scored(score, gameId), ownerOfAda()),
    );
  }

  givenASignedInPlayer(session: Session): this {
    return this.arrange(() => this.sessions.write(session));
  }

  // Each later write of the progress of the account of Ada for `gameId` rejects.
  givenAFullDiskForTheProgressOfTheAccount(gameId: GameId): this {
    return this.arrange(() =>
      this.store.failWrites(undefined, progressKeyOf(gameId, SessionMother.ada())),
    );
  }

  givenAStoreThatRefusesWrites(): this {
    return this.arrange(() => this.store.failWrites());
  }

  whenTheAppStarts(): Promise<this> {
    return this.recorded(() => this.act(() => this.adoption.atAppStart()));
  }

  whenTheProgressIsLoaded(gameId: GameId): Promise<this> {
    return this.recorded(() => this.act(() => this.loadProgress.execute({ gameId })));
  }

  whenThePlayerLogsIn(): Promise<this> {
    return this.act(() => this.accounts.Login.execute(SessionMother.credentials()));
  }

  // Reads the account of Ada. A key with no record is not loaded, so the read stays a read.
  protected override async observe(): Promise<void> {
    for (const gameId of GAMES) {
      const stored = this.store.saved(progressKeyOf(gameId, SessionMother.ada()));
      this.scores.set(
        gameId,
        stored === undefined
          ? undefined
          : (await this.progress.load(ownerOfAda(), gameId))?.bestScore(),
      );
    }
  }

  // `undefined` says that the account of Ada holds no progress of the game.
  thenTheAccountHoldsTheScore(gameId: GameId, score: number | undefined): this {
    expect(this.scores.get(gameId)).toEqual(score === undefined ? undefined : Score.of(score));
    return this;
  }

  thenTheAnonymousProgressIs(gameId: GameId, kept: boolean): this {
    expect(this.store.saved(progressKeyOf(gameId)) !== undefined).toBe(kept);
    return this;
  }

  thenNothingIsWritten(): this {
    expect(this.store.writtenKeys()).toEqual([]);
    return this;
  }

  // Runs `when` after the given steps, with the log of the writes empty, so only its own writes count.
  private async recorded(when: () => Promise<this>): Promise<this> {
    await this.arranged();
    this.store.forgetWrites();
    return when();
  }
}

function ownerOfAda(): ProgressOwner {
  return ProgressOwner.of(userIdOf(SessionMother.ada()));
}
