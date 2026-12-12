import { BundledLevelRepository } from '../../../../src/adapters/bundled-level-repository';
import { LocalAchievementCounterRepository } from '../../../../src/adapters/local-achievement-counter-repository';
import { LocalProgressRepository } from '../../../../src/adapters/local-progress-repository';
import { SessionManager } from '../../../../src/adapters/session-manager';
import type { Achievement } from '../../../../src/application/achievements/achievement';
import type { AchievementSummary } from '../../../../src/application/achievements/list-achievements';
import type { Session } from '../../../../src/application/ports/session';
import type { GameId } from '../../../../src/domain/shared/game-id';
import { userIdOf } from '../../application/session-parts';
import { valueOf } from '../../application/game-use-cases';
import { AccountGatewayDouble } from '../../doubles/account-gateway-double';
import { KeyValueStoreDouble } from '../../doubles/key-value-store-double';
import { SecretStoreDouble } from '../../doubles/secret-store-double';
import { delivered } from '../../engine/value-receiver';
import { GameIdMother } from '../../mothers/game-id-mother';
import { LevelFileMother } from '../../mothers/level-file-mother';
import { SessionMother } from '../../mothers/session-mother';
import { TestingApi } from '../testing-api';
import { accountUseCasesOver } from '../wiring/account-wiring';
import { adoptionOver, listAchievementsOver } from '../wiring/progress-wiring';

// The device registers one game in these cases.
const GAME = GameIdMother.lines();

// The saved text of counters: the best count and the total of the game (the version 1 of the shape).
const textOf = (best: number, total: number) => JSON.stringify({ version: 1, best, total });

// The key of the saved counters of `gameId`: of the account of `session`, or, with no session, of
// the counters played with no account (ACH-11, decision 66).
function counterKeyOf(gameId: GameId, session?: Session): string {
  const account = session === undefined ? '' : `${userIdOf(session)}:`;
  return `achievement-counters:${account}${delivered(gameId)}`;
}

// The best count and the total of a saved text, or `undefined` for a key with no text.
function countsIn(text: string | undefined): { best: number; total: number } | undefined {
  if (text === undefined) return undefined;
  const { best, total } = JSON.parse(text) as { best: number; total: number };
  return { best, total };
}

// The Testing API of the counters of the achievements per owner (issue #467, ACH-11). `Login` and
// `ListAchievements` run over the real `LocalProgressRepository`, the real
// `LocalAchievementCounterRepository` and the real `SessionManager`, on stores in memory. Only the
// stores and the account gateway are doubles. The device registers Hexa Lines. The accounts of the
// cases are Ada and Grace.
export class AchievementOwnersTestingApi extends TestingApi<unknown> {
  private readonly store = new KeyValueStoreDouble();
  private readonly sessions = new SessionManager(new SecretStoreDouble());
  private readonly progress = new LocalProgressRepository(this.store, this.sessions);
  private readonly counters = new LocalAchievementCounterRepository(this.store);
  private readonly gateway = new AccountGatewayDouble();
  private readonly accounts = accountUseCasesOver(
    this.gateway,
    this.sessions,
    adoptionOver(this.progress, [GAME], this.counters),
  );
  private achievements: readonly Achievement[] = [];
  private listed: readonly AchievementSummary[] = [];

  givenTheAchievements(...achievements: Achievement[]): this {
    this.achievements = achievements;
    return this;
  }

  // The counters that the player saved with no account.
  givenCountersWithNoAccount(best: number, total: number): this {
    return this.arrange(() => this.store.set(counterKeyOf(GAME), textOf(best, total)));
  }

  // The counters that the account of `session` already stores.
  givenCountersOfTheAccount(session: Session, best: number, total: number): this {
    return this.arrange(() => this.store.set(counterKeyOf(GAME, session), textOf(best, total)));
  }

  // A saved text of the counters with no account that the app cannot read (MRG-06 for the counters).
  givenUnreadableCountersWithNoAccount(text: string): this {
    return this.arrange(() => this.store.set(counterKeyOf(GAME), text));
  }

  // A saved text of the counters of the account of `session` that the app cannot read.
  givenUnreadableCountersOfTheAccount(session: Session, text: string): this {
    return this.arrange(() => this.store.set(counterKeyOf(GAME, session), text));
  }

  givenASignedInPlayer(session: Session): this {
    return this.arrange(() => this.sessions.write(session));
  }

  givenThePlayerLoggedInAs(session: Session): this {
    return this.arrange(async () => {
      this.gateway.signInAs(session);
      await this.accounts.Login.execute(SessionMother.credentials());
    });
  }

  givenTheListedStatusesWere(...completed: boolean[]): this {
    return this.arrange(async () => {
      const list = listAchievementsOver(
        new BundledLevelRepository(LevelFileMother.inventedLevels()),
        this.progress,
        this.counters,
        this.achievements,
      );
      const summaries = valueOf(await list.execute({}));
      expect(summaries.map((summary) => summary.completed)).toEqual(completed);
    });
  }

  // The player signs out: the owner of the progress is anonymous again.
  givenASignedOutPlayer(): this {
    return this.arrange(() => this.sessions.signOut());
  }

  // Each later write of the counters of the account of `session` rejects.
  givenAFullDiskForTheCountersOf(session: Session): this {
    return this.arrange(() => this.store.failWrites(undefined, counterKeyOf(GAME, session)));
  }

  whenThePlayerLogsInAs(session: Session): Promise<this> {
    this.gateway.signInAs(session);
    return this.act(() => this.accounts.Login.execute(SessionMother.credentials()));
  }

  async whenTheAchievementsAreListed(): Promise<this> {
    // The level files are invented, so no bundled level is read (#639).
    const list = listAchievementsOver(
      new BundledLevelRepository(LevelFileMother.inventedLevels()),
      this.progress,
      this.counters,
      this.achievements,
    );
    await this.act(() => list.execute({}));
    this.listed = this.value() as AchievementSummary[];
    return this;
  }

  // The status of each achievement, in the order of the list.
  thenTheStatusesAre(...completed: boolean[]): this {
    expect(this.listed.map((summary) => summary.completed)).toEqual(completed);
    return this;
  }

  // One `save-failed` error for each failed merge, and none when `count` is 0 (#473).
  thenTheFailedMergesAre(count: number): this {
    const failed = (this.value() as { failedDeliveries?: readonly { code: string }[] })
      .failedDeliveries;
    expect(failed?.map(({ code }) => code) ?? []).toEqual(Array(count).fill('save-failed'));
    return this;
  }

  // `undefined` says that the key of the account holds no counters.
  thenTheCountersOfTheAccountAre(
    session: Session,
    counts: { best: number; total: number } | undefined,
  ): this {
    expect(countsIn(this.store.saved(counterKeyOf(GAME, session)))).toEqual(counts);
    return this;
  }

  // The text under the key of the account, as it is saved.
  thenTheStoredCountersOfTheAccountAre(session: Session, text: string): this {
    expect(this.store.saved(counterKeyOf(GAME, session))).toBe(text);
    return this;
  }

  // The text that the merge set aside, or `undefined` when it set none aside.
  thenTheSetAsideCountersAre(text: string | undefined): this {
    expect(this.store.saved(`unreadable-achievement-counters:${delivered(GAME)}`)).toBe(text);
    return this;
  }

  // `undefined` says that the anonymous key holds no counters.
  thenTheCountersWithNoAccountAre(counts: { best: number; total: number } | undefined): this {
    expect(countsIn(this.store.saved(counterKeyOf(GAME)))).toEqual(counts);
    return this;
  }
}
