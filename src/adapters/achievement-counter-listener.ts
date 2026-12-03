import type { CountMoveEventRequest } from '../application/achievements/count-move-event';
import type { UseCase } from '../application/use-case';
import {
  countsForAchievements,
  type CountsForAchievements,
} from '../domain/achievements/counts-for-achievements';
import type { GameEvent } from '../domain/engine/events/game-events';
import type { GameId } from '../domain/shared/game-id';
import type { GameEventListener } from './game-event-listener';

// The first listener of `GameEventBus` (issue #362, part 2 of #277). It hears the events of
// a move of #361 and gives each event that counts for the achievements to the use case
// `CountMoveEvent` of layer 2 (issue #557). The use case saves the counters of the game through
// the `AchievementCounterRepository` port (issue #363), and the goals of #364 read them.
// Each event that counts for the achievements implements `CountsForAchievements` of the domain
// and records its own count (issue #406, classes.md decision 60). So the listener names no
// event class and imports no variant (rule `achievement-listener-no-variants`):
// - `LinesCleared` keeps its count of lines as a best count, the most lines at once.
// - `TileMerged` keeps the value of its tile as a best count, the highest tile.
// - `StackCleared` adds one goal of Hexa Sort to the total.
// It ignores every other event, `GameEnded` included. It receives the game id of an event through
// `deliverTo()`, as a listener of the edge (rule R-no-delivery-call).
// The listener loads and saves no domain object. The composition root gives it the use case
// inside its aspects, so `LoggingAspect` writes one entry for each count, a failed save included.
// The bus calls `onEvent()` and waits for nothing, but the use case saves asynchronously. So each
// event queues one call of the use case. A call starts only after the call before it ends, so two
// events of one move never overwrite each other. A failed call stops no later call, and the
// listener keeps no failure. `saved()` waits for every queued call.
export class AchievementCounterListener implements GameEventListener {
  private queue: Promise<void> = Promise.resolve();

  constructor(private readonly countMoveEvent: UseCase<CountMoveEventRequest, void>) {}

  onEvent(event: GameEvent): void {
    if (!countsForAchievements(event)) return;
    event.deliverTo({ receive: (gameId) => this.enqueue(gameId, event) });
  }

  // Waits for every call that the events heard so far queued. It never throws: the use case
  // answers each failure in its `Result`, and its aspects log it.
  async saved(): Promise<void> {
    await this.queue;
  }

  // Queues the count of `event` in the counters of the game `gameId`.
  // A use case that rejects has no other place to report to, so the queue ignores the rejection
  // and goes on with the next call.
  private enqueue(gameId: GameId, event: CountsForAchievements): void {
    this.queue = this.queue
      .then(() => this.countMoveEvent.execute({ gameId, event }))
      .then(
        () => undefined,
        () => undefined,
      );
  }
}
