import type { GameEventPublisher } from '../../../src/application/ports/game-event-publisher';
import type { GameEvent } from '../../../src/domain/engine/events/game-events';

// A double of the `GameEventPublisher` port that fails on every event (issue #495).
export class ThrowingPublisher implements GameEventPublisher {
  publish(_event: GameEvent): void {
    throw new Error('The event bus is down.');
  }
}
