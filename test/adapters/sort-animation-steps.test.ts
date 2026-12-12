/** @jest-environment node */
import { SortStateMapper } from '../../src/adapters/sort-state-mapper';
import { gameUseCases, valueOf } from '../support/application/game-use-cases';
import { square, squareTopology, type SquareCoord } from '../support/engine/square-topology';
import { SortMoveMother } from '../support/mothers/move-sort-mother';
import {
  placeFrom,
  row,
  sortFactory,
  sortGame,
  sortState,
  tiles,
} from '../support/variants/hexa-sort/sort-game';

// Issue #857: the steps of the animation of a Hexa Sort cascade, from the events of the real engine
// and `ApplyMove`. No test shows the motion (APP-NFR-16).

const view = (...colors: string[]) => ({ colors });

describe('The animation steps of a Sort move', () => {
  it('should_hold_each_stack_until_its_run_leaves_or_lands_when_a_sort_move_cascades', async () => {
    const { length, content, offered } = SortMoveMother.twoClearsInOneTurn();
    const game = sortGame(
      sortState({
        board: row(
          length,
          content.map(([col, cell]) => [square(col, 0), cell]),
        ),
        offered,
      }),
    );
    const mapper = new SortStateMapper<SquareCoord>(squareTopology);
    const before = [...game.snapshot().boardCopy().occupiedCells()].map(
      ([at, cell]) => [at, mapper.toView(cell)] as const,
    );
    const { games, applyMove } = gameUseCases(sortFactory());
    games.replace(game);

    const answer = valueOf(await applyMove.execute({ move: placeFrom(0, 1) }));

    const [left, middle, right] = [square(0, 0), square(1, 0), square(2, 0)];
    const reds = (count: number) => tiles('red', count);
    const blues = (count: number) => tiles('blue', count);
    expect(mapper.animationOf(answer.events ?? [], before)).toEqual([
      { kind: 'snap', spaces: [middle], cue: 'place' },
      {
        kind: 'travel',
        from: middle,
        to: left,
        view: view(...reds(4)),
        held: [[middle, view('blue', ...reds(4))]],
      },
      { kind: 'bump', spaces: [left], held: [[left, view(...reds(6))]] },
      { kind: 'wave', spaces: [left], cue: 'stack-cleared', held: [[left, view(...reds(10))]] },
      {
        kind: 'travel',
        from: middle,
        to: right,
        view: view('blue'),
        held: [[middle, view('blue')]],
      },
      { kind: 'bump', spaces: [right], held: [[right, view('green', ...blues(9))]] },
      {
        kind: 'wave',
        spaces: [right],
        cue: 'stack-cleared',
        held: [[right, view('green', ...blues(10))]],
      },
    ]);
  });
});
