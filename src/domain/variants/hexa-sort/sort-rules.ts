import type { ReadonlyBoard } from '../../engine/board/board';
import { Outcome } from '../../engine/events/outcome';
import { Resolution } from '../../engine/turn/resolution';
import { BaseGameRules } from '../../engine/turn/rules';
import type { ColorStack } from './color-stack';
import { GoalRun } from './goal-run';
import { PlaceStack } from './place-stack';
import type { SortState } from './sort-state';
import { TraySlot } from './tray-slot';

// A top run of this many tiles of one color clears its stack (statement §1.3, SOR-12).
// The accepted rule of issue #56: a top run of 10 or more removes the whole stack,
// tiles of other colors below included, and counts one goal.
// The goal run is a `GoalRun`, and the stack compares its top run with it (issue #524).
const GOAL_RUN = GoalRun.of(10);

// The rules of Hexa Sort (statement §1.3). The player places the stack of one slot of the tray
// on an empty cell (issue #353). Then the top tiles of neighbor stacks with the same top color
// move, in cascade, to the stack with most of that color.
// The rules ask the topology for the neighbors, so they run on any geometry (D4).
// The rules decide. The state changes itself: the rules call `placeStack()`,
// `moveRun()` and `clearStack()`. The rules ask the photo of the state and `canPlace()`.
// A photo never changes, so the rules take a new photo after each change of the state.
// The rules read no field of a move: they give the move to the state, and they ask
// the move for its cell (classes.md decision 43).
export class SortRules<TCoord> extends BaseGameRules<PlaceStack<TCoord>, SortState<TCoord>> {
  protected isValid(state: SortState<TCoord>, move: PlaceStack<TCoord>): boolean {
    return state.canPlace(move);
  }

  // Each slot that holds a stack, on each free cell, from the first slot.
  *validMoves(state: SortState<TCoord>): Iterable<PlaceStack<TCoord>> {
    const photo = state.snapshot();
    const cells = photo.boardCopy().coordinates();
    for (const [index, stack] of photo.trayStacks().entries()) {
      if (stack === undefined) continue;
      for (const at of cells) {
        const move = PlaceStack.on(TraySlot.of(index), at);
        if (state.canPlace(move)) yield move;
      }
    }
  }

  // One placed stack counts one move (#176), so the stars by moves keep their meaning.
  protected apply(state: SortState<TCoord>, move: PlaceStack<TCoord>): SortState<TCoord> {
    state.placeStack(move);
    state.countMove();
    return state;
  }

  // The cascade starts at the placed stack. Each transfer changes the stacks it touches,
  // so the cascade checks them again. Each transfer joins two runs into one,
  // so the number of runs on the board falls and the cascade ends.
  protected resolve(state: SortState<TCoord>): Resolution {
    const placedAt = state.snapshot().lastPlacedAt();
    const pending: TCoord[] = placedAt === undefined ? [] : [placedAt];
    for (let at = pending.shift(); at !== undefined; at = pending.shift()) {
      clearIfGoal<TCoord>(state, at);
      pending.push(...transfer<TCoord>(state, at));
    }
    return Resolution.resolved();
  }

  // The goals reached win. A board with no empty cell, or an empty tray, loses.
  protected evaluate(state: SortState<TCoord>): Outcome {
    const photo = state.snapshot();
    if (photo.goal().isReachedBy(photo.goalsReached())) return Outcome.victory;
    return this.noValidMove(state) ? Outcome.gameOver : Outcome.playing;
  }
}

// Moves top runs between the stack at `at` and its neighbors with the same top color.
// It returns the cells that changed, or none when no neighbor shares the color.
// It reads one photo before the moves. The moves change only the stacks of `givers` and `target`.
function transfer<TCoord>(state: SortState<TCoord>, at: TCoord): TCoord[] {
  const board = state.snapshot().boardCopy();
  const color = board.occupantAt(at)?.top();
  if (color === undefined) return [];
  const matches = [...board.neighborhood(at)].filter(
    (n) => board.occupantAt(n)?.top()?.equals(color) === true,
  );
  if (matches.length === 0) return [];
  const target = targetOf(board, at, matches);
  // When `at` is the target, every matching neighbor gives its run to it.
  // Otherwise only `at` gives its run, because the other neighbors can lie away from the target.
  const givers = board.key(target).equals(board.key(at)) ? matches : [at];
  for (const giver of givers) state.moveRun(giver, target);
  clearIfGoal(state, target);
  return [...givers, target];
}

// The stack with the longest top run wins. The accepted rule of issue #56: the amount
// compared is the size of the top run, and a tie goes to the stack whose coordinate key
// comes first. `CoordKey.isBefore()` compares the keys by plain string order (code units, `<`),
// not by `localeCompare`, so the order is the same on every device and locale (issue #246).
// The key order does not depend on when a cell was filled or emptied (gap G108.3).
function targetOf<TCoord>(
  board: ReadonlyBoard<ColorStack, TCoord>,
  first: TCoord,
  others: readonly TCoord[],
): TCoord {
  const run = (c: TCoord) => board.occupantAt(c)?.topRun().length ?? 0;
  const key = (c: TCoord) => board.key(c);
  return others.reduce((best, c) => {
    const longer = run(c) - run(best);
    return longer > 0 || (longer === 0 && key(c).isBefore(key(best))) ? c : best;
  }, first);
}

// The accepted rule of issue #56: a top run of `GOAL_RUN` or more removes
// the whole stack and counts one goal. The stack answers whether its top run reaches the goal.
// `SortState.clearStack()` takes `GOAL_RUN` and checks the top run again (#629).
// It keeps an empty stack on the cell and the size for the scoring (#98).
function clearIfGoal<TCoord>(state: SortState<TCoord>, at: TCoord): void {
  const cell = state.snapshot().boardCopy().occupantAt(at);
  if (cell === undefined || !cell.topRunReaches(GOAL_RUN)) return;
  state.clearStack(at, GOAL_RUN);
}
