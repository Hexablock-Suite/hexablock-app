import type { GameEventPublisher } from '../../../src/application/ports/game-event-publisher';
import type { GameEvent } from '../../../src/domain/engine/events/game-events';
import type { GamePhase } from '../../../src/domain/engine/turn/game-phase';
import { dataOf, type GameEndedData } from '../engine/game-ended';
import { phaseNameOf } from '../engine/phase-name';

// A publisher that notes the phase of the running game when it receives an event.
// So a test sees whether `ApplyMove` delivers the event after the engine saves the turn.
export class PhaseReadingPublisher implements GameEventPublisher {
  readonly received: [GameEndedData, string][] = [];
  private games: { running(): { currentPhase(): GamePhase } } | undefined;

  watch(games: { running(): { currentPhase(): GamePhase } }): void {
    this.games = games;
  }

  publish(event: GameEvent): void {
    const phase = this.games?.running().currentPhase();
    this.received.push([dataOf(event), phase === undefined ? 'none' : phaseNameOf(phase)]);
  }
}
