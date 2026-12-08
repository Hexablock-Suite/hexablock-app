import type { AchievementCounterRepository } from '../application/ports/achievement-counter-repository';
import type { AnonymousCounters } from '../application/ports/anonymous-counters';
import { ProgressOwner } from '../application/ports/progress-owner';
import { AchievementCount } from '../domain/achievements/achievement-count';
import { AchievementCounters } from '../domain/achievements/achievement-counters';
import type { GameId } from '../domain/shared/game-id';
import { onlyValue, valueOf } from './delivered';
import type { KeyValueStore } from './key-value-store';
import { isObject, numberIn } from './saved-json';

// The version of the saved shape of the counters. A new shape gets a new number, so a later app
// can tell old saved counters from new ones (epic #277).
const VERSION = 1;
const INVALID = 'The saved counters of the achievements of a game are not valid.';
const UNKNOWN_VERSION =
  'The saved counters of the achievements of a game have a version that this app does not read.';

// The saved counters of one game: the version of the shape, the best count and the total.
interface SavedCounters {
  readonly version: number;
  readonly best: number;
  readonly total: number;
}

// Adapter of the `AchievementCounterRepository` port over the local storage (classes.md
// decision 57, issue #363). It keeps the counters of each game as one JSON text in a
// `KeyValueStore`, next to the progress of `LocalProgressRepository`, so the saved progress does not
// change.
// The key carries the owner, as the key of the progress does (ACH-11, issue #467, classes.md
// decision 66). The key of a user is `achievement-counters:<user id>:<game id>`. The key of the
// anonymous owner is `achievement-counters:<game id>`: the anonymous space, the key of every counter
// saved before #467, so no migration runs and no saved text changes. A game id has no `:`, so the
// two keys never meet. Every call takes the owner that the use case read.
// It also implements `AnonymousCounters`, the second role of the one repository of the counters:
// `mergeAnonymousInto()` merges the anonymous space into the key of a user and forgets it after the
// save. The repository never calls it: `AnonymousAdoption` decides when the merge runs. So `load()`
// only reads, and `save()` writes only the key of its owner.
// If the removal fails after the save, a later merge adds the total twice (classes.md, decision 66).
// An anonymous text that cannot be read never blocks a sign-in (ACH-12, #467, as MRG-06 does for the
// progress): the merge moves it to `unreadable-achievement-counters:<game id>`, one slot for each
// game, and goes on with nothing to merge. `load()` still throws on it, and the counters of a user
// that cannot be read are never set aside.
// It follows `LocalProgressRepository` and shares its helpers (`saved-json.ts` and
// `delivered.ts`): it reads each value of the domain with `valueOf()`, which calls
// `deliverTo(receiver)` (rule R-no-delivery-call), and on a load it
// builds each count again with `AchievementCount.of()` and the counters with `start()`,
// `recordBest()` and `addToTotal()`. So the counters keep their rules on the way back.
// A saved text that is not JSON throws a `SyntaxError`. Saved counters of another version or of
// the wrong shape throw a `RangeError`, and so does a value that `AchievementCount` refuses.
// A load never writes, so the store keeps a saved text that the adapter cannot read.
export class LocalAchievementCounterRepository
  implements AchievementCounterRepository, AnonymousCounters
{
  constructor(private readonly store: KeyValueStore) {}

  async load(owner: ProgressOwner, gameId: GameId): Promise<AchievementCounters | undefined> {
    const text = await this.store.get(keyOf(owner, gameId));
    if (text === undefined) return undefined;
    return countersOf(gameId, JSON.parse(text));
  }

  async save(owner: ProgressOwner, counters: AchievementCounters): Promise<void> {
    const { key, saved } = onlyValue<{ key: string; saved: SavedCounters }>((keep) =>
      counters.deliverTo({
        receive: (gameId, best, total) =>
          keep({
            key: keyOf(owner, gameId),
            saved: { version: VERSION, best: valueOf(best), total: valueOf(total) },
          }),
      }),
    );
    await this.store.set(key, JSON.stringify(saved));
  }

  async mergeAnonymousInto(owner: ProgressOwner, gameId: GameId): Promise<void> {
    if (owner.equals(ProgressOwner.anonymous)) return;
    const anonymous = await this.loadAnonymousOrSetAside(gameId);
    if (anonymous === undefined) return;
    const merged = (await this.load(owner, gameId)) ?? AchievementCounters.start(gameId);
    merged.mergeWith(anonymous);
    await this.save(owner, merged);
    await this.store.remove(keyOf(ProgressOwner.anonymous, gameId));
  }

  // The anonymous counters of the game, or `undefined` when it has none. A text that cannot be read
  // moves to `unreadable-achievement-counters:<game id>`: the copy is written first, and the
  // anonymous key goes after, so a failed write loses nothing. Then the merge has nothing to merge
  // (MRG-06 for the counters, #467). A failure of the store itself still rejects. `load()` never
  // does this, and the counters of a user are never set aside, as the progress of a user is not.
  private async loadAnonymousOrSetAside(gameId: GameId): Promise<AchievementCounters | undefined> {
    const key = keyOf(ProgressOwner.anonymous, gameId);
    const text = await this.store.get(key);
    if (text === undefined) return undefined;
    try {
      return countersOf(gameId, JSON.parse(text));
    } catch (thrown) {
      if (!isUnreadable(thrown)) throw thrown;
      await this.store.set(setAsideKeyOf(gameId), text);
      await this.store.remove(key);
      return undefined;
    }
  }
}

// The key of the counters of the game `gameId` that were set aside because no code could read them.
function setAsideKeyOf(gameId: GameId): string {
  return `unreadable-achievement-counters:${valueOf(gameId)}`;
}

// Whether `thrown` says that a saved text is no counters: a `SyntaxError` of `JSON.parse()` or a
// `RangeError` of `countersOf()` and of the domain. Any other failure is a bug or a failed store.
function isUnreadable(thrown: unknown): boolean {
  return thrown instanceof SyntaxError || thrown instanceof RangeError;
}

// The key of the counters of the game `gameId` of `owner` in the store.
function keyOf(owner: ProgressOwner, gameId: GameId): string {
  const userId = valueOf<string | undefined>(owner);
  return userId === undefined
    ? `achievement-counters:${valueOf(gameId)}`
    : `achievement-counters:${userId}:${valueOf(gameId)}`;
}

// The counters of the game `gameId` from their saved JSON. Each count goes through
// `AchievementCount.of()`, which checks it.
function countersOf(gameId: GameId, data: unknown): AchievementCounters {
  if (!isObject(data)) throw new RangeError(INVALID);
  if (data.version !== VERSION) throw new RangeError(UNKNOWN_VERSION);
  const best = AchievementCount.of(numberIn(data, 'best', INVALID));
  const total = AchievementCount.of(numberIn(data, 'total', INVALID));
  const counters = AchievementCounters.start(gameId);
  counters.recordBest(best);
  counters.addToTotal(total);
  return counters;
}
