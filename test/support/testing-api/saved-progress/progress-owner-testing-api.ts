import { BundledLevelRepository } from '../../../../src/adapters/bundled-level-repository';
import { LocalProgressRepository } from '../../../../src/adapters/local-progress-repository';
import { SessionManager } from '../../../../src/adapters/session-manager';
import { ProgressOwner } from '../../../../src/application/ports/progress-owner';
import type { Session } from '../../../../src/application/ports/session';
import type { GameProgress } from '../../../../src/domain/progress/game-progress';
import type { Stars } from '../../../../src/domain/progress/stars';
import { TopologyId } from '../../../../src/domain/shared/topology-id';
import { InMemoryKeyValueStore } from '../../adapters/in-memory-key-value-store';
import { InMemorySecretStore } from '../../adapters/in-memory-secret-store';
import { saveIn } from '../../adapters/saved-progress';
import { valueOf } from '../../application/game-use-cases';
import { delivered } from '../../engine/value-receiver';
import { GameIdMother } from '../../mothers/game-id-mother';
import { LevelFileMother } from '../../mothers/level-file-mother';
import { TestingApi } from '../testing-api';
import { adoptionOver, listLevelsOver, loadProgressOver } from '../wiring/progress-wiring';

// What the device shows of Hexa Fit: whether `LoadProgress` reads a saved progress, and the
// stars of the first two levels of the hexagon in the list of `ListLevels`. Since #519
// `LoadProgress` answers a read record with the high score only, and a Fit progress has none.
export interface Shown {
  readonly loaded: boolean;
  readonly listed: (number | undefined)[];
}

// The Testing API of `LoadProgress` and `ListLevels` on one device (issue #495). Both run the
// real `LocalProgressRepository` with the real `SessionManager`, each on a store in memory,
// and the real `BundledLevelRepository` over the invented level files of `LevelFileMother`, so no
// bundled level is read (#639). A new device has no signed-in player.
export class ProgressOwnerTestingApi extends TestingApi {
  private readonly secrets = new InMemorySecretStore();
  private readonly sessions = new SessionManager(this.secrets);
  private readonly progress = new LocalProgressRepository(
    new InMemoryKeyValueStore(),
    this.sessions,
  );
  private readonly adoption = adoptionOver(this.progress, [
    GameIdMother.lines(),
    GameIdMother.fit(),
    GameIdMother.sort(),
    GameIdMother.merge(),
  ]);
  private readonly loadProgress = loadProgressOver(this.progress);
  private readonly listLevels = listLevelsOver(
    new BundledLevelRepository(LevelFileMother.inventedLevels()),
    this.progress,
  );
  private shown: Shown | undefined;
  private session: Session | undefined | 'not read' = 'not read';

  givenAProgressSavedWithNoAccount(progress: GameProgress): this {
    return this.arrange(() => saveIn(this.progress, progress));
  }

  givenTheSavedProgressOfTheUser(userId: string, progress: GameProgress): this {
    return this.arrange(() => saveIn(this.progress, progress, ProgressOwner.of(userId)));
  }

  givenASignedInPlayer(session: Session): this {
    return this.arrange(() => this.sessions.write(session));
  }

  givenTheTokenIsRemoved(session: Session): this {
    return this.arrange(() => this.sessions.clear(session));
  }

  // The text that the device keeps as its session.
  givenTheDeviceKeepsTheSessionText(text: string): this {
    return this.arrange(() => this.secrets.set('session', text));
  }

  // The app starts: `AnonymousAdoption` runs its app start operation, as the root provider does (#565).
  givenTheAppHasStarted(): this {
    return this.arrange(async () => {
      valueOf(await this.adoption.atAppStart());
    });
  }

  async whenTheDeviceShowsHexaFit(): Promise<this> {
    await this.arranged();
    const gameId = GameIdMother.fit();
    const loaded = valueOf(await this.loadProgress.execute({ gameId }));
    const listed = valueOf(await this.listLevels.execute({ gameId, figure: TopologyId.hex }));
    const starsIn = (stars: Stars | undefined) =>
      stars === undefined ? undefined : delivered(stars);
    this.shown = {
      loaded: loaded !== undefined,
      listed: listed.levels.slice(0, 2).map(({ stars }) => starsIn(stars)),
    };
    return this;
  }

  // Removes the token as `SessionAspect` does, and reads the session that the device then keeps.
  async whenTheTokenIsRemoved(session: Session): Promise<this> {
    await this.arranged();
    await this.sessions.clear(session);
    this.session = await this.sessions.read();
    return this;
  }

  thenItShows(shown: Shown): this {
    expect(this.shown).toEqual(shown);
    return this;
  }

  thenThereIsNoSession(): this {
    expect(this.session).toBeUndefined();
    return this;
  }
}
