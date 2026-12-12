/** @jest-environment node */
import { Outcome } from '../../../../src/domain/engine/events/outcome';
import { Moves } from '../../../../src/domain/shared/moves';
import { Score } from '../../../../src/domain/shared/score';
import { Board } from '../../../../src/domain/engine/board/board';
import { BoardShape } from '../../../../src/domain/engine/geometry/board-shape';
import { GameEnded } from '../../../../src/domain/engine/events/game-events';
import { PieceFitted } from '../../../../src/domain/variants/hexa-fit/piece-fitted';
import { GameEngine } from '../../../../src/domain/engine/turn/game-engine';
import { GameId } from '../../../../src/domain/shared/game-id';
import type { GridTopology } from '../../../../src/domain/engine/geometry/grid-topology';
import { Piece } from '../../../../src/domain/engine/board/piece';
import { FixedListPieceSource } from '../../../../src/domain/engine/random/piece-source';
import { RegionSize } from '../../../../src/domain/engine/geometry/region-size';
import type { IScoringPolicy } from '../../../../src/domain/engine/turn/scoring-policy';
import { CellNode, ShapeGroup } from '../../../../src/domain/engine/geometry/shape-node';
import { Turns } from '../../../../src/domain/engine/geometry/turns';
import {
  PlaceFitPiece,
  RemoveFitPiece,
  type FitMove,
} from '../../../../src/domain/variants/hexa-fit/fit-move';
import { FitRules } from '../../../../src/domain/variants/hexa-fit/fit-rules';
import { FitState, type FitSnapshot } from '../../../../src/domain/variants/hexa-fit/fit-state';
import { PieceId } from '../../../../src/domain/variants/hexa-fit/piece-id';
import { fitStateOf } from '../../../support/variants/hexa-fit/fit-game';
import {
  fitLevelFile,
  squareFitLevelFile,
  triangleFitLevelFile,
} from '../../../support/variants/hexa-fit/fit-level-file';
import { witnessPlay } from '../../../support/variants/hexa-fit/fit-witness';
import { square, squareTopology, type SquareCoord } from '../../../support/engine/square-topology';
import { gameEndedOf } from '../../../support/engine/game-ended';
import { MATCH_ID } from '../../../support/engine/match-id';
import { BOARD_ID, STATE_ID } from '../../../support/engine/entity-ids';
import { delivered } from '../../../support/engine/value-receiver';
import { fitViewData } from '../../../support/variants/view-data';
import { phaseShownBy } from '../../../support/engine/phase-name';
import { playMove } from '../../../support/engine/play-move';

// The Fit rules suite (APP-NFR-12: one rules suite per variant).
// The square double keeps the coordinates easy to read. The triangle double has
// six rotation steps of 60°, like the hexagonal topology (A5, D4).

const A = PieceId.of('a');
const B = PieceId.of('b');
const NO_TURN = Turns.of(0);

// These tests give no points. The use case tests check the Fit scoring,
// the accepted rule of issue #59 (D22).
const noPoints: IScoringPolicy<FitState<SquareCoord>> = { score: () => Score.of(0) };

function piece<TCoord>(id: PieceId, cells: TCoord[]): Piece<PieceId, TCoord> {
  return new Piece(new ShapeGroup(cells.map((c) => new CellNode(c))), id);
}

function figure<TCoord>(
  topology: GridTopology<TCoord>,
  shape: BoardShape<TCoord>,
): Board<PieceId, TCoord> {
  return new Board<PieceId, TCoord>(BOARD_ID, shape, topology);
}

// The two horizontal dominoes of `dominoLevel()`.
function dominoPieces(): FixedListPieceSource<Piece<PieceId, SquareCoord>> {
  const domino = [square(0, 0), square(1, 0)];
  return new FixedListPieceSource([piece(A, domino), piece(B, domino)]);
}

// A 2 × 2 square figure and two horizontal dominoes: they cover it exactly.
function dominoLevel(): FitState<SquareCoord> {
  const shape = squareTopology.region(RegionSize.of(2));
  return FitState.start(STATE_ID, MATCH_ID, figure(squareTopology, shape), dominoPieces());
}

// The photo of a live state, or the photo itself. Only a photo shows the board.
function photoOf<TCoord>(state: FitState<TCoord> | FitSnapshot<TCoord>): FitSnapshot<TCoord> {
  return state instanceof FitState ? state.snapshot() : state;
}

function engineOn(initial: FitState<SquareCoord>) {
  const engine = new GameEngine<PieceId, SquareCoord, FitMove<SquareCoord>, FitState<SquareCoord>>(
    MATCH_ID,
    GameId.of('hexa-fit'),
    new FitRules<SquareCoord>(),
    noPoints,
  );
  engine.start(initial);
  return engine;
}

// The filled cells as `col,row=id` text, sorted, so a test compares whole boards.
function cellsOf<TCoord>(state: FitState<TCoord> | FitSnapshot<TCoord>): string[] {
  const board = photoOf(state).boardCopy();
  return board
    .occupiedCells()
    .map(([c, id]) => `${delivered(board.key(c))}=${delivered(id)}`)
    .sort();
}

function trayOf<TCoord>(state: FitState<TCoord> | FitSnapshot<TCoord>): string[] {
  return fitViewData(photoOf(state).view()).remaining.map((p) => delivered(p.occupant()));
}

describe('Hexa Fit rules', () => {
  it('should_win_when_the_pieces_cover_the_figure_exactly', () => {
    const engine = engineOn(dominoLevel());
    playMove(engine, new PlaceFitPiece(A, NO_TURN, square(0, 0)));

    const outcome = playMove(engine, new PlaceFitPiece(B, NO_TURN, square(0, 1)));

    expect(outcome).toBe(Outcome.victory);
    expect(phaseShownBy(engine, new PlaceFitPiece(A, NO_TURN, square(0, 0)))).toBe('victory');
    expect(trayOf(engine.snapshot())).toEqual([]);
  });

  it('should_record_the_victory_after_the_last_placement_when_the_pieces_cover_the_figure_exactly', () => {
    const engine = engineOn(dominoLevel());

    playMove(engine, new PlaceFitPiece(A, NO_TURN, square(0, 0)));
    playMove(engine, new PlaceFitPiece(B, NO_TURN, square(0, 1)));

    // Each placement gives its `PieceFitted` (#293), and the last one also ends the game.
    const events = engine.takeEvents();
    expect(events).toEqual([
      expect.any(PieceFitted),
      expect.any(PieceFitted),
      expect.any(GameEnded),
    ]);
    expect(gameEndedOf(events[2]).isVictory()).toBe(true);
  });

  // Three invented levels, one for each figure. Their witnesses also turn pieces.
  it.each([fitLevelFile(), squareFitLevelFile(), triangleFitLevelFile()])(
    'should_win_the_level_when_the_pieces_follow_the_witness_of_its_file',
    (file) => {
      const { outcomes, moves } = witnessPlay(file);

      const playing = file.section.witness.slice(1).map(() => Outcome.playing);
      expect(outcomes).toEqual([...playing, Outcome.victory]);
      expect(moves).toEqual(Moves.of(file.section.witness.length));
    },
  );

  it('should_keep_playing_and_never_lose_when_no_tray_piece_fits', () => {
    // A row of three cells. A single cell in the middle leaves two cells apart,
    // so the domino fits nowhere. Fit has no defeat (REQUIREMENTS.md §1).
    const shape = BoardShape.of([square(0, 0), square(1, 0), square(2, 0)]);
    const pieces = () =>
      new FixedListPieceSource([piece(A, [square(0, 0)]), piece(B, [square(0, 0), square(1, 0)])]);
    const engine = engineOn(
      FitState.start(STATE_ID, MATCH_ID, figure(squareTopology, shape), pieces()),
    );

    const outcome = playMove(engine, new PlaceFitPiece(A, NO_TURN, square(1, 0)));

    expect(outcome).toBe(Outcome.playing);
    expect(phaseShownBy(engine, new RemoveFitPiece(A))).toBe('playing');
    const live = fitStateOf(engine.snapshot(), pieces());
    const moves = [...new FitRules<SquareCoord>().validMoves(live)];
    expect(moves.filter((move) => move instanceof PlaceFitPiece)).toEqual([]);
    expect(moves).toContainEqual(new RemoveFitPiece(A));
  });
});

// Edge cases of the walkthrough of PR #106 (issue #120).
describe('FitRules edge cases', () => {
  it('should_keep_playing_with_an_empty_tray_and_no_valid_move_when_the_level_has_no_piece', () => {
    // The game is won only when the pieces cover the figure, and Fit has no defeat (fit-rules.ts).
    // A level without pieces never covers its figure.
    const rules = new FitRules<SquareCoord>();
    const empty = FitState.start(
      STATE_ID,
      MATCH_ID,
      figure(squareTopology, squareTopology.region(RegionSize.of(2))),
      new FixedListPieceSource<Piece<PieceId, SquareCoord>>([]),
    );
    const engine = engineOn(empty);

    const outcome = playMove(engine, new PlaceFitPiece(A, NO_TURN, square(0, 0)));

    expect(trayOf(empty)).toEqual([]);
    expect([...rules.validMoves(empty)]).toEqual([]);
    expect(outcome).toBe(Outcome.playing);
    expect(phaseShownBy(engine, new PlaceFitPiece(A, NO_TURN, square(0, 0)))).toBe('playing');
    expect(cellsOf(engine.snapshot())).toEqual([]);
  });

  it('should_keep_the_filled_figure_cells_and_reject_a_piece_on_them_when_the_figure_starts_with_content', () => {
    // A piece fits only on free cells of the figure (fit-rules.ts). The state copies the figure.
    const board = figure(squareTopology, squareTopology.region(RegionSize.of(2)));
    board.occupy(square(0, 0), PieceId.of('x'));
    const domino = [square(0, 0), square(1, 0)];
    const start = FitState.start(
      STATE_ID,
      MATCH_ID,
      board,
      new FixedListPieceSource([piece(A, domino), piece(B, domino)]),
    );
    const engine = engineOn(start);

    const overlap = playMove(engine, new PlaceFitPiece(A, NO_TURN, square(0, 0)));
    const free = playMove(engine, new PlaceFitPiece(A, NO_TURN, square(0, 1)));

    expect(cellsOf(start)).toEqual(['0,0=x']);
    expect(overlap).toBe(Outcome.playing);
    expect(free).toBe(Outcome.playing);
    expect(cellsOf(engine.snapshot())).toEqual(['0,0=x', '0,1=a', '1,1=a']);
    expect(trayOf(engine.snapshot())).toEqual(['b']);
  });

  // Issue #425: no Fit move has a `kind`, so the message names the class of the value.
  it('should_refuse_the_move_by_its_class_and_keep_the_game_when_the_move_is_not_a_fit_move', () => {
    // A value outside the `FitMove` union reaches the game only through a cast.
    class JumpMove {}
    const jump = new JumpMove() as unknown as FitMove<SquareCoord>;
    const engine = engineOn(dominoLevel());

    expect(() => playMove(engine, jump)).toThrow(new RangeError('Unknown Fit move: JumpMove.'));

    expect(phaseShownBy(engine, new PlaceFitPiece(A, NO_TURN, square(0, 0)))).toBe('playing');
    expect(cellsOf(engine.snapshot())).toEqual([]);
    expect(trayOf(engine.snapshot())).toEqual(['a', 'b']);
  });
});
