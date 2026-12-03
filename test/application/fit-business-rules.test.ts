/** @jest-environment node */
import type { MoveResult } from '../../src/application/game/move-result';
import { Piece } from '../../src/domain/engine/board/piece';
import { Outcome } from '../../src/domain/engine/events/outcome';
import { BoardShape } from '../../src/domain/engine/geometry/board-shape';
import { HexGeometry } from '../../src/domain/engine/geometry/hex-geometry';
import { hex, type HexCoord } from '../../src/domain/engine/geometry/hex-topology';
import { CellNode, ShapeGroup } from '../../src/domain/engine/geometry/shape-node';
import { Turns } from '../../src/domain/engine/geometry/turns';
import { LevelId } from '../../src/domain/progress/level-id';
import { GameId } from '../../src/domain/shared/game-id';
import { TopologyId } from '../../src/domain/shared/topology-id';
import { FitFactory } from '../../src/domain/variants/hexa-fit/fit-factory';
import { FitLevel } from '../../src/domain/variants/hexa-fit/fit-level';
import {
  PlaceFitPiece,
  RemoveFitPiece,
  RotateFitPiece,
} from '../../src/domain/variants/hexa-fit/fit-move';
import type { FitView } from '../../src/domain/variants/hexa-fit/fit-state';
import type { PieceId } from '../../src/domain/variants/hexa-fit/piece-id';
import { CompositionRoot } from '../../src/infrastructure/composition-root';
import { errorOf, gameUseCases, valueOf } from '../support/application/game-use-cases';
import { RecordingLogger } from '../support/application/recording-logger';
import { ManualClock } from '../support/engine/manual-clock';
import { delivered } from '../support/engine/value-receiver';
import { A, B, C } from '../support/variants/hexa-fit/fit-game';
import { fitViewData } from '../support/variants/view-data';

// The place, turn, remove, move count and no-defeat rules of Hexa Fit, FIT-01 to FIT-13 of
// section 12 of `docs/REQUIREMENTS.md` (issue #560). Each case plays its moves through `ApplyMove`
// on the real engine. Most cases start the bundled level `fit-01` through the composition root.
// Its figure has the 6 cells (0, 0), (1, 0), (2, 0), (0, 1), (1, 1) and (2, 1). Its pieces are
// `a`, a triangle of 3 cells, `b`, a domino, and `c`, one cell. A rejected move gives no state,
// so a case then plays one valid move and reads the state after it.
// The cases of FIT-03, FIT-07, FIT-10 and FIT-19 are in `apply-move-fit-pieces.test.ts` and
// `start-game-fit-level.test.ts` (issue #579).

const FIT = GameId.of('hexa-fit');
const hexTopology = new HexGeometry().createTopology();

const place = (id: PieceId, rotation: number, q: number, r: number) =>
  new PlaceFitPiece(id, Turns.of(rotation), hex(q, r));
const rotate = (id: PieceId, steps: number) => new RotateFitPiece(id, Turns.of(steps));
const remove = (id: PieceId) => new RemoveFitPiece(id);

// The moves of a new game of the bundled level `fit-01`, started through the composition root.
// `play` fails the test when the use case refuses the move. `refuse` gives the error code,
// and it fails the test when the use case accepts the move.
async function fit01() {
  const root = new CompositionRoot({ clock: new ManualClock(), logger: new RecordingLogger() });
  const { startGame, applyMove } = root.gameUseCases(FIT);
  valueOf(await startGame.execute({ levelId: LevelId.of('fit-01') }));
  const play = async (move: unknown) => valueOf(await applyMove.execute({ move }));
  const refuse = async (move: unknown) => errorOf(await applyMove.execute({ move })).code;
  return { play, refuse };
}

// What a move result shows: the piece on each filled cell as `q,r:piece`, sorted, the tray,
// the placed pieces and the move count.
function shown(result: MoveResult<unknown, unknown>) {
  const { remaining, placed, moves } = fitViewData(result.payload as FitView<unknown>);
  const cells = result.cells as [HexCoord, PieceId][];
  return {
    cells: cells.map(([c, id]) => `${delivered(hexTopology.key(c))}:${delivered(id)}`).sort(),
    tray: remaining.map((piece) => delivered(piece.occupant())),
    placed: placed.map((id) => delivered(id)),
    moves: delivered(moves),
  };
}

// The keys of the free cells of a move result, sorted.
function freeKeys(result: MoveResult<unknown, unknown>): string[] {
  return (result.freeSpaces as HexCoord[]).map((c) => delivered(hexTopology.key(c))).sort();
}

describe('FIT-01 a piece is placed only inside the figure', () => {
  it('should_answer_move_rejected_when_one_cell_of_a_fit_piece_leaves_the_figure', async () => {
    const { play, refuse } = await fit01();

    // `b` at (2, 0) covers (2, 0) and (3, 0). The cell (3, 0) is outside the figure.
    const code = await refuse(place(B, 0, 2, 0));
    const next = await play(place(C, 0, 0, 0));

    expect(code).toBe('move-rejected');
    expect(shown(next)).toEqual({ cells: ['0,0:c'], tray: ['a', 'b'], placed: ['c'], moves: 1 });
  });
});

describe('FIT-02 two pieces never overlap', () => {
  it('should_answer_move_rejected_when_a_fit_piece_overlaps_a_placed_piece', async () => {
    const { play, refuse } = await fit01();
    await play(place(A, 0, 0, 0));

    // `b` at (1, 0) covers (1, 0), a cell of `a`, and the free cell (2, 0).
    const code = await refuse(place(B, 0, 1, 0));
    const next = await play(place(C, 0, 2, 1));

    expect(code).toBe('move-rejected');
    expect(shown(next)).toEqual({
      cells: ['0,0:a', '0,1:a', '1,0:a', '2,1:c'],
      tray: ['b'],
      placed: ['a', 'c'],
      moves: 2,
    });
  });
});

describe('FIT-04 a piece turns in steps of the topology', () => {
  it('should_place_the_turned_cells_when_a_fit_piece_is_placed_with_a_rotation', async () => {
    const { play } = await fit01();

    // One step of 60 degrees turns the cell (1, 0) of `b` to (0, 1).
    const result = await play(place(B, 1, 2, 0));

    expect(shown(result).cells).toEqual(['2,0:b', '2,1:b']);
  });

  it('should_place_the_unturned_cells_when_a_fit_piece_is_placed_with_a_full_turn', async () => {
    const { play } = await fit01();

    // Six steps of 60 degrees are a full turn on hexagons.
    const result = await play(place(B, 6, 0, 0));

    expect(shown(result).cells).toEqual(['0,0:b', '1,0:b']);
  });
});

// A chiral piece of 4 cells and a figure of its mirror image. No turn of the piece is the mirror
// image, so the piece fits the figure only when it is mirrored.
const CHIRAL_PIECE = [hex(0, 0), hex(1, 0), hex(1, 1), hex(2, 1)];
const MIRROR_FIGURE = [hex(0, 0), hex(0, 1), hex(1, 1), hex(1, 2)];

// The use cases of a game of one Fit level on the hexagon: the figure `MIRROR_FIGURE` and the one
// piece `a` with the cells `CHIRAL_PIECE`.
function mirrorLevelGame() {
  const piece = new Piece(new ShapeGroup(CHIRAL_PIECE.map((c) => new CellNode(c))), A);
  const level = FitLevel.of(TopologyId.hex, BoardShape.of(MIRROR_FIGURE), [piece], []);
  return gameUseCases(new FitFactory(new HexGeometry(), level, new ManualClock()));
}

describe('FIT-05 pieces are never mirrored, only turned', () => {
  it('should_answer_move_rejected_when_a_piece_fits_only_as_its_mirror_image', async () => {
    const { startGame, applyMove } = mirrorLevelGame();
    valueOf(await startGame.execute({}));

    // Every turn of the piece, with its origin on every cell of the figure.
    const accepted: string[] = [];
    for (let rotation = 0; rotation < 6; rotation += 1) {
      for (const at of MIRROR_FIGURE) {
        const move = new PlaceFitPiece(A, Turns.of(rotation), at);
        const result = await applyMove.execute({ move });
        if (result.ok || result.error.code !== 'move-rejected') {
          accepted.push(`${rotation} at ${delivered(hexTopology.key(at))}`);
        }
      }
    }

    expect(accepted).toEqual([]);
  });
});

describe('FIT-06 a placed piece turns only when the turned piece fits', () => {
  it('should_turn_the_piece_when_the_turned_piece_fits', async () => {
    const { play } = await fit01();
    await play(place(B, 0, 0, 0));

    const result = await play(rotate(B, 1));

    expect(shown(result)).toEqual({
      cells: ['0,0:b', '0,1:b'],
      tray: ['a', 'c'],
      placed: ['b'],
      moves: 2,
    });
  });

  it('should_answer_move_rejected_and_keep_the_piece_when_the_turned_piece_leaves_the_figure', async () => {
    const { play, refuse } = await fit01();
    await play(place(B, 0, 0, 0));

    // Two steps turn the cell (1, 0) of `b` to (-1, 1), outside the figure.
    const code = await refuse(rotate(B, 2));
    const next = await play(place(C, 0, 2, 0));

    expect(code).toBe('move-rejected');
    expect(shown(next)).toEqual({
      cells: ['0,0:b', '1,0:b', '2,0:c'],
      tray: ['a'],
      placed: ['b', 'c'],
      moves: 2,
    });
  });

  it('should_answer_move_rejected_and_keep_the_piece_when_the_turned_piece_overlaps_another_piece', async () => {
    const { play, refuse } = await fit01();
    await play(place(B, 0, 0, 0));
    await play(place(C, 0, 0, 1));

    // One step turns the cell (1, 0) of `b` to (0, 1), the cell of `c`.
    const code = await refuse(rotate(B, 1));
    const next = await play(remove(C));

    expect(code).toBe('move-rejected');
    expect(shown(next)).toEqual({
      cells: ['0,0:b', '1,0:b'],
      tray: ['a', 'c'],
      placed: ['b'],
      moves: 3,
    });
  });
});

describe('FIT-08 a rotation of no net turn is rejected and counts no move', () => {
  it('should_answer_move_rejected_and_keep_the_move_count_when_a_rotation_turns_a_piece_by_zero_steps', async () => {
    const { play, refuse } = await fit01();
    await play(place(B, 0, 0, 0));

    const code = await refuse(rotate(B, 0));
    const next = await play(place(C, 0, 2, 0));

    expect(code).toBe('move-rejected');
    expect(shown(next).moves).toBe(2);
  });

  it('should_answer_move_rejected_and_keep_the_move_count_when_a_rotation_turns_a_piece_by_a_full_turn', async () => {
    const { play, refuse } = await fit01();
    await play(place(B, 0, 0, 0));

    const code = await refuse(rotate(B, 6));
    const next = await play(place(C, 0, 2, 0));

    expect(code).toBe('move-rejected');
    expect(shown(next).moves).toBe(2);
  });
});

describe('FIT-09 removing a placed piece frees its cells and returns it to the tray', () => {
  it('should_free_the_cells_and_return_the_piece_to_the_tray_when_a_placed_piece_is_removed', async () => {
    const { play } = await fit01();
    await play(place(A, 0, 0, 0));
    await play(place(B, 1, 2, 0));

    const result = await play(remove(A));

    expect(shown(result)).toEqual({
      cells: ['2,0:b', '2,1:b'],
      tray: ['a', 'c'],
      placed: ['b'],
      moves: 3,
    });
    expect(freeKeys(result)).toEqual(['0,0', '0,1', '1,0', '1,1']);
  });
});

describe('FIT-11 each accepted place, turn or removal counts 1 move', () => {
  it('should_count_one_move_when_a_placed_piece_is_turned', async () => {
    const { play } = await fit01();
    const placed = await play(place(B, 0, 0, 0));

    const turned = await play(rotate(B, 1));

    expect([shown(placed).moves, shown(turned).moves]).toEqual([1, 2]);
  });

  it('should_count_one_move_when_a_placed_piece_is_removed', async () => {
    const { play } = await fit01();
    const placed = await play(place(B, 0, 0, 0));

    const removed = await play(remove(B));

    expect([shown(placed).moves, shown(removed).moves]).toEqual([1, 2]);
  });

  it('should_keep_the_move_count_when_a_fit_move_is_rejected', async () => {
    const { play, refuse } = await fit01();
    await play(place(B, 0, 0, 0));

    // A rejected place, a rejected turn and a rejected removal.
    const codes = [
      await refuse(place(C, 0, 1, 0)),
      await refuse(rotate(B, 2)),
      await refuse(remove(A)),
    ];
    const next = await play(place(C, 0, 2, 0));

    expect(codes).toEqual(['move-rejected', 'move-rejected', 'move-rejected']);
    expect(shown(next).moves).toBe(2);
  });
});

describe('FIT-13 Hexa Fit has no defeat', () => {
  it('should_keep_playing_and_allow_a_removal_when_no_remaining_piece_fits', async () => {
    const { play, refuse } = await fit01();
    await play(place(B, 0, 1, 0));

    // The free cells (0, 1), (1, 1) and (2, 1) form a row, and the triangle `a` is the only
    // piece of the tray.
    const stuck = await play(place(C, 0, 0, 0));
    const triangle: string[] = [];
    for (let rotation = 0; rotation < 6; rotation += 1) {
      for (const [q, r] of [
        [0, 0],
        [1, 0],
        [2, 0],
        [0, 1],
        [1, 1],
        [2, 1],
      ]) {
        triangle.push(await refuse(place(A, rotation, q, r)));
      }
    }
    const removed = await play(remove(B));

    expect(new Set(triangle)).toEqual(new Set(['move-rejected']));
    expect(stuck.outcome).toBe(Outcome.playing);
    expect(removed.outcome).toBe(Outcome.playing);
    expect(shown(removed)).toEqual({ cells: ['0,0:c'], tray: ['a', 'b'], placed: ['c'], moves: 3 });
  });
});
