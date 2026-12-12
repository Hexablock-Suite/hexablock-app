import type { MoveResult } from '../../../../src/application/game/move-result';
import type { PieceId } from '../../../../src/domain/variants/hexa-fit/piece-id';
import type { FitView } from '../../../../src/domain/variants/hexa-fit/fit-state';
import { delivered } from '../../engine/value-receiver';
import { fitViewData } from '../../variants/view-data';
import { LevelTimeTestingApi } from './level-time-testing-api';

// What a screen reads in an answer of a timed Fit game. `cells` holds each filled space with the
// id of its piece.
interface FitScreen {
  readonly cells: readonly (readonly [at: unknown, piece: PieceId])[];
  readonly score: number;
  readonly outcome: string;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly remaining: readonly PieceId[];
  readonly placed: readonly PieceId[];
  readonly elapsedMs: number;
}

// The Fit view keeps its fields private, so the test reads the data that it delivers (#245).
function screenOf(answer: MoveResult<unknown, unknown, unknown>) {
  const { remaining, placed } = fitViewData(answer.payload as FitView<unknown>);
  return {
    cells: answer.cells,
    score: delivered(answer.score),
    outcome: delivered(answer.outcome),
    canUndo: answer.canUndo,
    canRedo: answer.canRedo,
    remaining: remaining.map((piece) => piece.occupant()),
    placed,
    elapsedMs: delivered(answer.elapsedMs!),
  };
}

// The Testing API of the answers of a timed Fit game through the use cases (#236 and #495).
export class FitAnswersTestingApi extends LevelTimeTestingApi {
  thenTheScreenReads(expected: FitScreen): this {
    expect(screenOf(this.value())).toEqual(expected);
    return this;
  }
}
