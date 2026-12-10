import type { GameEventPublisher } from '../../../src/application/ports/game-event-publisher';
import type { GameEvent } from '../../../src/domain/engine/events/game-events';
import { dataOf, type GameEndedData } from '../engine/game-ended';
import { phaseShownBy, type PhaseShowingGame } from '../engine/phase-name';

// A publisher that notes the phase of the running game when it receives an event.
// The game shows its phase through its answer to the move `probe`.
// So a test sees whether `ApplyMove` delivers the event after the engine saves the turn.
export class PhaseReadingPublisher implements GameEventPublisher {
  readonly received: [GameEndedData, string][] = [];
  private watched: { games: { running(): PhaseShowingGame<unknown> }; probe: unknown } | undefined;

  watch(games: { running(): PhaseShowingGame<unknown> }, probe: unknown): void {
    this.watched = { games, probe };
  }

  publish(event: GameEvent): void {
    const phase =
      this.watched === undefined
        ? 'none'
        : phaseShownBy(this.watched.games.running(), this.watched.probe);
    this.received.push([dataOf(event), phase]);
  }
}
