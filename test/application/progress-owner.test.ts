/** @jest-environment node */
import { BundledLevelRepository } from '../../src/adapters/bundled-level-repository';
import { LocalProgressRepository } from '../../src/adapters/local-progress-repository';
import { SessionManager } from '../../src/adapters/session-manager';
import { ListLevels } from '../../src/application/levels/list-levels';
import { ProgressOwner } from '../../src/application/ports/progress-owner';
import { Session } from '../../src/application/ports/session';
import { LoadProgress } from '../../src/application/progress/load-progress';
import { GameProgress } from '../../src/domain/progress/game-progress';
import { LevelId } from '../../src/domain/progress/level-id';
import { ProgressRecord } from '../../src/domain/progress/progress-model';
import { Stars } from '../../src/domain/progress/stars';
import { GameId } from '../../src/domain/shared/game-id';
import { Score } from '../../src/domain/shared/score';
import { TopologyId } from '../../src/domain/shared/topology-id';
import { InMemoryKeyValueStore } from '../support/adapters/in-memory-key-value-store';
import { InMemorySecretStore } from '../support/adapters/in-memory-secret-store';
import { saveIn } from '../support/adapters/saved-progress';
import { valueOf } from '../support/application/game-use-cases';
import { delivered } from '../support/engine/value-receiver';

// Issue #579, case R11 (MRG-04, OWN-01, OWN-02): whose progress `LoadProgress` and `ListLevels`
// show. Both run the real `LocalProgressRepository` with the real `SessionManager`, each on a
// store in memory, and the bundled levels. The owner of the progress is the last signed-in user.

const FIT = GameId.of('hexa-fit');
const ADA = new Session('token-of-ada', '0b6f6a4e-1c2d-4e5f-8a9b-0c1d2e3f4a5b');
const GRACE = new Session('token-of-grace', '7c1e2d3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f');

// A device with no signed-in player: the stores, the session manager and the two use cases.
function device() {
  const store = new InMemoryKeyValueStore();
  const secrets = new InMemorySecretStore();
  const sessions = new SessionManager(secrets);
  const progress = new LocalProgressRepository(store, sessions);
  return {
    store,
    secrets,
    sessions,
    progress,
    loadProgress: new LoadProgress(progress),
    listLevels: new ListLevels(new BundledLevelRepository(), progress),
  };
}

// A progress of Hexa Fit with a won result of `stars` stars for each level of `levelIds`.
function wonFit(stars: number, ...levelIds: string[]): GameProgress {
  const progress = GameProgress.start(FIT);
  for (const levelId of levelIds) {
    progress.recordLevel(
      ProgressRecord.of({
        gameId: FIT,
        score: Score.of(0),
        levelId: LevelId.of(levelId),
        stars: Stars.of(stars),
      }),
    );
  }
  return progress;
}

// What the device shows of the first two Fit levels of the hexagon: the stars that
// `LoadProgress` gives for each, and the stars of each in the list of `ListLevels`.
async function shown(on: ReturnType<typeof device>) {
  const loaded = valueOf(await on.loadProgress.execute({ gameId: FIT }));
  const listed = valueOf(await on.listLevels.execute({ gameId: FIT, figure: TopologyId.hex }));
  const starsIn = (stars: Stars | undefined) =>
    stars === undefined ? undefined : delivered(stars);
  return {
    loaded: ['fit-01', 'fit-02'].map((id) => starsIn(loaded?.starsOf(LevelId.of(id)))),
    listed: listed.levels.slice(0, 2).map(({ stars }) => starsIn(stars)),
  };
}

describe('the progress that a signed-in user sees', () => {
  // A device that signed in before #46 kept the progress of the user in the anonymous space.
  it('should_show_the_anonymous_progress_when_a_signed_in_user_has_none_stored', async () => {
    const on = device();
    await saveIn(on.progress, wonFit(3, 'fit-01'));
    await on.sessions.write(ADA);

    const answer = await shown(on);

    expect(answer).toEqual({ loaded: [3, undefined], listed: [3, undefined] });
  });

  // The key of the user holds progress before the anonymous space gets any, so no merge runs.
  it('should_not_show_the_anonymous_progress_when_the_signed_in_user_has_progress', async () => {
    const on = device();
    await saveIn(on.progress, wonFit(1, 'fit-01'), ProgressOwner.of(ADA.userId));
    await saveIn(on.progress, wonFit(3, 'fit-01', 'fit-02'));
    await on.sessions.write(ADA);

    const answer = await shown(on);

    expect(answer).toEqual({ loaded: [1, undefined], listed: [1, undefined] });
  });

  it('should_show_only_its_own_progress_when_a_second_account_reads', async () => {
    const on = device();
    await on.sessions.write(ADA);
    await saveIn(on.progress, wonFit(2, 'fit-01'), ProgressOwner.of(ADA.userId));

    await on.sessions.write(GRACE);
    const answer = await shown(on);

    expect(answer).toEqual({ loaded: [undefined, undefined], listed: [undefined, undefined] });
  });

  // A refused token clears the session: the token goes, and the user stays the owner.
  it('should_keep_the_progress_of_the_last_user_when_the_token_is_removed', async () => {
    const on = device();
    await on.sessions.write(ADA);
    await saveIn(on.progress, wonFit(2, 'fit-01'), ProgressOwner.of(ADA.userId));

    await on.sessions.clear();
    const answer = await shown(on);

    expect(answer).toEqual({ loaded: [2, undefined], listed: [2, undefined] });
    await expect(on.sessions.read()).resolves.toBeUndefined();
  });

  // Issue #581: a device that signed in under #45 kept a session of version 1. It still names
  // the owner, so the user sees the progress of the account.
  it('should_show_the_progress_of_the_user_when_the_device_kept_a_session_of_version_1', async () => {
    const on = device();
    await on.secrets.set(
      'session',
      JSON.stringify({ version: 1, userId: ADA.userId, token: ADA.token }),
    );
    await saveIn(on.progress, wonFit(2, 'fit-01'), ProgressOwner.of(ADA.userId));

    const answer = await shown(on);

    expect(answer).toEqual({ loaded: [2, undefined], listed: [2, undefined] });
  });

  // Issue #581: a kept session that the manager cannot read names no owner, so the device shows
  // the anonymous progress and no use case fails.
  it('should_show_the_anonymous_progress_when_the_kept_session_cannot_be_read', async () => {
    const on = device();
    await on.secrets.set('session', 'not json');
    await saveIn(on.progress, wonFit(3, 'fit-01'));

    const answer = await shown(on);

    expect(answer).toEqual({ loaded: [3, undefined], listed: [3, undefined] });
  });
});
