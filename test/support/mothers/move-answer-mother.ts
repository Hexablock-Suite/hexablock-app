import { Piece } from '../../../src/domain/engine/board/piece';
import { GameEnded } from '../../../src/domain/engine/events/game-events';
import { Outcome } from '../../../src/domain/engine/events/outcome';
import { hex } from '../../../src/domain/engine/geometry/hex-topology';
import { CellNode, ShapeGroup } from '../../../src/domain/engine/geometry/shape-node';
import { MatchId } from '../../../src/domain/engine/match-id';
import { ElapsedTime } from '../../../src/domain/shared/elapsed-time';
import { GameId } from '../../../src/domain/shared/game-id';
import { Moves } from '../../../src/domain/shared/moves';
import { Score } from '../../../src/domain/shared/score';
import { PieceFitted } from '../../../src/domain/variants/hexa-fit/piece-fitted';
import { PiecePlaced } from '../../../src/domain/variants/hexa-lines/piece-placed';
import { MergeTile } from '../../../src/domain/variants/hexa-merge/merge-tile';
import { TileAdded } from '../../../src/domain/variants/hexa-merge/tile-added';
import { TilesSlid } from '../../../src/domain/variants/hexa-merge/tiles-slid';
import { ClearedStacks } from '../../../src/domain/variants/hexa-sort/cleared-stacks';
import { GoalCount } from '../../../src/domain/variants/hexa-sort/goal-count';
import { StackPlaced } from '../../../src/domain/variants/hexa-sort/stack-placed';
import { square } from '../engine/square-topology';
import { A } from '../variants/hexa-fit/fit-game';
import { red } from '../variants/hexa-lines/lines-game';
import { stack } from '../variants/hexa-sort/sort-game';

// The answers of `ApplyMove` to the first move of each variant that `GameSessionTestingApi`
// plays (issue #811). They are the answers of the code before #245, written out as values.
// `freeSpaces` joins them since #170: the free spaces of the board, in the order of its shape.
// A view keeps its fields private, so `payload` holds the data that the view delivers.

// The id of the first match that the id generator of the variant runs gives.
const FIRST_MATCH = MatchId.of('match-1');

// The data of the view of each variant after its start (#862).
// Lines fills its tray with three single cells.
function linesStartPayload(): object {
  const single = new Piece(new CellNode(square(0, 0)), red);
  return { tray: [single, single, single] };
}

// Fit offers its one domino.
function fitStartPayload(): object {
  const cells = new ShapeGroup([new CellNode(square(0, 0)), new CellNode(square(1, 0))]);
  return { remaining: [new Piece(cells, A)], placed: [], moves: Moves.of(0) };
}

// Sort offers its two stacks and leaves the third slot empty.
function sortStartPayload(): object {
  return {
    tray: [stack('red'), stack('blue'), undefined],
    goalsDone: ClearedStacks.of(0),
    goalsNeeded: GoalCount.of(5),
  };
}

function mergeStartPayload(): object {
  return { targetReached: false };
}

// The Lines move places one cell on the corner of the square board.
function firstLinesMove(): object {
  const single = new Piece(new CellNode(square(0, 0)), red);
  return {
    cells: [[square(0, 0), red]],
    freeSpaces: [
      square(1, 0),
      square(2, 0),
      square(0, 1),
      square(1, 1),
      square(2, 1),
      square(0, 2),
      square(1, 2),
      square(2, 2),
    ],
    score: Score.of(1),
    // The point of the placed cell, the only point of the turn (#294).
    points: Score.of(1),
    outcome: Outcome.playing,
    canUndo: false,
    canRedo: false,
    hasUndo: false,
    payload: { tray: [single, single] },
    // The placement clears no line, so its only event is `PiecePlaced` (#293).
    events: [expect.any(PiecePlaced)],
  };
}

// The Fit move places the one domino, so it fills the figure and wins the level.
function firstFitMove(): object {
  return {
    cells: [
      [square(0, 0), A],
      [square(1, 0), A],
    ],
    freeSpaces: [],
    score: Score.of(0),
    // Hexa Fit has no points, so its turn adds none (#294).
    points: Score.of(0),
    outcome: Outcome.victory,
    canUndo: false,
    canRedo: false,
    hasUndo: true,
    payload: { remaining: [], placed: [A], moves: Moves.of(1) },
    elapsedMs: ElapsedTime.ofMs(0),
    moves: Moves.of(1),
    // The piece fills the figure: one `PieceFitted` (#293), then the end of the game.
    events: [
      new PieceFitted(GameId.of('hexa-fit'), FIRST_MATCH, [square(0, 0), square(1, 0)]),
      new GameEnded(GameId.of('hexa-fit'), FIRST_MATCH, Outcome.victory, Score.of(0)),
    ],
  };
}

// The Sort move places the red stack of the tray on the corner of the square board.
function firstSortMove(): object {
  return {
    cells: [[square(0, 0), stack('red')]],
    freeSpaces: [square(1, 0), square(0, 1), square(1, 1)],
    score: Score.of(0),
    // Hexa Sort has no points, so its turn adds none (#294).
    points: Score.of(0),
    outcome: Outcome.playing,
    canUndo: false,
    canRedo: false,
    hasUndo: false,
    payload: {
      tray: [undefined, stack('blue'), undefined],
      goalsDone: ClearedStacks.of(0),
      goalsNeeded: GoalCount.of(5),
    },
    moves: Moves.of(1),
    elapsedMs: ElapsedTime.ofMs(0),
    events: [new StackPlaced(GameId.of('hexa-sort'), FIRST_MATCH, square(0, 0), stack('red'))],
  };
}

// The Merge move slides the tiles of the hexagon once.
function firstMergeMove(): object {
  return {
    cells: [
      [hex(1, 0), MergeTile.of(2)],
      [hex(0, 1), MergeTile.of(4)],
      [hex(1, -1), MergeTile.of(2)],
    ],
    freeSpaces: [hex(-1, 0), hex(-1, 1), hex(0, -1), hex(0, 0)],
    score: Score.of(0),
    // The first slide merges no tile, so its turn adds no point (#294).
    points: Score.of(0),
    outcome: Outcome.playing,
    canUndo: true,
    canRedo: false,
    hasUndo: true,
    payload: { targetReached: false },
    // The slide moves the tiles and adds one, with no merge (#293).
    events: [expect.any(TilesSlid), expect.any(TileAdded)],
  };
}

export const MoveAnswerMother = {
  linesStartPayload,
  fitStartPayload,
  sortStartPayload,
  mergeStartPayload,
  firstLinesMove,
  firstFitMove,
  firstSortMove,
  firstMergeMove,
};
