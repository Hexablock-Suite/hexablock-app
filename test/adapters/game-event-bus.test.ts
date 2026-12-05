/** @jest-environment node */
import { GameEventBus } from '../../src/adapters/game-event-bus';
import { PlacePiece } from '../../src/domain/variants/hexa-lines/place-piece';
import { TrayPosition } from '../../src/domain/variants/hexa-lines/tray-position';
import { RecordingListener } from '../support/adapters/recording-listener';
import { MemoryGameRepository, valueOf } from '../support/application/game-use-cases';
import { describeGameEventPublisherContract } from '../support/contracts/game-event-publisher-contract';
import { square, squareTopology } from '../support/engine/square-topology';
import { applyMoveOver } from '../support/testing-api/wiring/play-wiring';
import { linesGame, linesState, piece } from '../support/variants/hexa-lines/lines-game';

// Issue #362: `GameEventBus` implements the `GameEventPublisher` port (view 4.3, Observer).
// It gives each event to its listeners in the order of subscription.

describeGameEventPublisherContract('GameEventBus', () => new GameEventBus());
describeGameEventPublisherContract('GameEventBus with a listener', () => {
  const bus = new GameEventBus();
  bus.subscribe(new RecordingListener('listener'));
  return bus;
});

describe('GameEventBus', () => {
  // `ApplyMove` counts one throw of the publisher as one failed delivery (decision 29).
  // So two listeners that refuse one event give one failed delivery, and the move is saved.
  it('should_answer_success_with_one_failed_delivery_when_two_listeners_of_the_bus_refuse_the_event_of_a_move', async () => {
    const bus = new GameEventBus();
    const calls: string[] = [];
    bus.subscribe(new RecordingListener('first', calls, new Error('The sound failed.')));
    bus.subscribe(new RecordingListener('second', calls, new Error('The counter failed.')));
    const games = new MemoryGameRepository();
    games.replace(
      linesGame(
        linesState(squareTopology, 3, {
          // (2, 0) stays free, so the placement clears no line: its one event is `PiecePlaced`.
          filled: [square(1, 0)],
          tray: [piece(square(0, 0)), piece(square(0, 0))],
        }),
      ).engine as never,
    );

    const result = valueOf(
      await applyMoveOver(games, bus).execute({
        move: new PlacePiece(TrayPosition.of(0), square(0, 0)),
      }),
    );

    expect(calls).toEqual(['first', 'second']);
    expect(result.failedDeliveries?.map((error) => [error.code, error.message])).toEqual([
      ['publish-failed', '2 of 2 listeners refused the event.'],
    ]);
  });
});
