import { LocalAchievementCounterRepository } from '../../../../src/adapters/local-achievement-counter-repository';
import { LocalProgressRepository } from '../../../../src/adapters/local-progress-repository';
import { ProgressOwner } from '../../../../src/application/ports/progress-owner';
import type { CountMoveEvent } from '../../../../src/application/achievements/count-move-event';
import type { GameId } from '../../../../src/domain/shared/game-id';
import { KeyValueStoreDouble } from '../../doubles/key-value-store-double';
import { countsOf } from '../../engine/counters-content';
import { delivered } from '../../engine/value-receiver';
import { TestingApi } from '../testing-api';
import { countMoveEventOver } from '../wiring/achievement-wiring';

// The key of the saved counters of `gameId`.
const keyOf = (gameId: GameId) => `achievement-counters:${delivered(gameId)}`;

type Request = Parameters<CountMoveEvent['execute']>[0];

// The Testing API of `CountMoveEvent` (issue #495). The real
// `LocalAchievementCounterRepository` runs over a store in memory.
export class CountMoveEventTestingApi extends TestingApi<void> {
  private readonly store = new KeyValueStoreDouble();
  private readonly counters = new LocalAchievementCounterRepository(this.store);
  private readonly countMoveEvent = countMoveEventOver(
    this.counters,
    new LocalProgressRepository(this.store),
  );
  private counted: ReturnType<typeof countsOf> | undefined;

  givenTheStoredCounters(gameId: GameId, text: string): this {
    return this.arrange(() => this.store.set(keyOf(gameId), text));
  }

  whenTheEventIsCounted(request: Request): Promise<this> {
    return this.act(() => this.countMoveEvent.execute(request));
  }

  async whenTheCountersAreReadBack(gameId: GameId): Promise<this> {
    await this.arranged();
    this.counted = countsOf(await this.counters.load(ProgressOwner.anonymous, gameId));
    return this;
  }

  thenItAnswersNoValue(): this {
    expect(this.value()).toBeUndefined();
    return this;
  }

  thenTheCountsAre(counts: { best: number; total: number }): this {
    expect(this.counted).toEqual(counts);
    return this;
  }

  thenTheStoredCountersAre(gameId: GameId, text: string): this {
    expect(this.store.saved(keyOf(gameId))).toBe(text);
    return this;
  }
}
