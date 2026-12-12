import type { MoveResult } from '../../../../src/application/game/move-result';
import type { ColorStack } from '../../../../src/domain/variants/hexa-sort/color-stack';
import type { SortView } from '../../../../src/domain/variants/hexa-sort/sort-state';
import { valueOf } from '../../application/game-use-cases';
import { GameIdMother } from '../../mothers/game-id-mother';
import { names } from '../../variants/hexa-sort/sort-game';
import { sortViewData } from '../../variants/view-data';
import { movesRoot } from '../moves/root-wiring';
import { TestingApi } from '../testing-api';

type Started = MoveResult<unknown, unknown, unknown>;

// The count of tiles and the count of color runs of `stack`. A run is the top run of what stays
// when the runs above it leave (D21).
function partsOf(stack: ColorStack): { tiles: number; runs: number } {
  let tiles = 0;
  let runs = 0;
  for (let rest = stack; !rest.isEmpty(); rest = rest.withoutTopRun()) {
    tiles += rest.topRun().length;
    runs += 1;
  }
  return { tiles, runs };
}

// The Testing API of `StartGame` of the default Hexa Sort game, as the composition root builds it
// on the hexagon (issue #570). The root has a manual clock and no store. Its random driver takes
// its seed from that clock, so each run of the test gets the same draws, and each new match of
// the root takes the next draw.
export class SortStartTestingApi extends TestingApi<Started> {
  private readonly root = movesRoot();

  // A start with no level id starts the default Sort game, not a level file.
  whenTheDefaultSortGameStarts(): Promise<this> {
    return this.act(() => this.root.gameUseCases(GameIdMother.sort()).startGame.execute({}));
  }

  // The one root starts the default Sort game `count` times, so each match takes another draw.
  async whenTheDefaultSortGameStartsTimes(count: number): Promise<this> {
    for (let start = 0; start < count; start += 1) await this.whenTheDefaultSortGameStarts();
    return this;
  }

  // The first tray has 3 slots, and each slot holds a stack.
  thenTheTrayOffersThreeStacks(): this {
    const { tray } = sortViewData(this.value().payload as SortView);
    expect(tray.map((stack) => stack !== undefined)).toEqual([true, true, true]);
    return this;
  }

  // The fewest and the most tiles and color runs of a stack of the first trays of every start.
  thenTheStacksSpan(expected: { tiles: [number, number]; runs: [number, number] }): this {
    const parts = this.results().flatMap((result) => this.stacksOf(valueOf(result)).map(partsOf));
    const tiles = parts.map((part) => part.tiles);
    const runs = parts.map((part) => part.runs);
    expect({
      tiles: [Math.min(...tiles), Math.max(...tiles)],
      runs: [Math.min(...runs), Math.max(...runs)],
    }).toEqual(expected);
    return this;
  }

  // The first trays of the last two starts differ.
  thenTheTwoTraysDiffer(): this {
    const [first, second] = this.results()
      .slice(-2)
      .map((result) => this.stacksOf(valueOf(result)).map((stack) => names(stack)));
    expect(first).toHaveLength(3);
    expect(second).not.toEqual(first);
    return this;
  }

  private stacksOf(started: Started): ColorStack[] {
    return sortViewData(started.payload as SortView).tray.flatMap((stack) =>
      stack === undefined ? [] : [stack],
    );
  }
}
