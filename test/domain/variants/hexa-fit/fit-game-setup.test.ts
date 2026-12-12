import { ElapsedTime } from '../../../../src/domain/shared/elapsed-time';
import { Turns } from '../../../../src/domain/engine/geometry/turns';
import { PlaceFitPiece } from '../../../../src/domain/variants/hexa-fit/fit-move';
import { ManualClock } from '../../../support/engine/manual-clock';
import { square } from '../../../support/engine/square-topology';
import { startVariant } from '../../../support/engine/variant-game';
import { A, threeDominoFitFactory } from '../../../support/variants/hexa-fit/fit-game';
import { playMove } from '../../../support/engine/play-move';

// The Fit factory creates the whole family of Hexa Fit (issue 99, classes.md decision 31).

describe('a new Hexa Fit game', () => {
  it('should_give_each_game_its_own_timer_when_the_fit_factory_starts_two_games', () => {
    const clock = new ManualClock();
    const factory = threeDominoFitFactory(clock);
    const first = startVariant(factory);
    const second = startVariant(factory);

    playMove(first.engine, new PlaceFitPiece(A, Turns.of(0), square(0, 0)));
    clock.advance(1_000);

    expect(first.engine.elapsedTime()).toEqual(ElapsedTime.ofMs(1_000));
    expect(second.engine.elapsedTime()).toEqual(ElapsedTime.ofMs(0));
  });
});
