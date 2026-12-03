import type { MoveResult } from '../../../../src/application/game/move-result';
import type { Result } from '../../../../src/application/result';
import type { FitView } from '../../../../src/domain/variants/hexa-fit/fit-state';
import { valueOf } from '../../application/game-use-cases';
import { fitViewData } from '../../variants/view-data';
import { LevelTimeTestingApi } from './level-time-testing-api';

// The part of a move result that a screen reads, with the ids of the pieces of the payload.
// The Fit view keeps its fields private, so the test reads the data that it delivers (#245).
function answerOf(result: Result<MoveResult<unknown, unknown, unknown>>) {
  const value = valueOf(result);
  const payload = fitViewData(value.payload as FitView<unknown>);
  return {
    cells: value.cells,
    score: value.score,
    outcome: value.outcome,
    canUndo: value.canUndo,
    canRedo: value.canRedo,
    remaining: payload.remaining.map((piece) => piece.occupant()),
    placed: payload.placed,
    elapsedMs: value.elapsedMs,
  };
}

// The Testing API of the answers of a timed Fit game through the use cases (#236 and #495).
export class FitAnswersTestingApi extends LevelTimeTestingApi {
  thenTheScreenReads(...expected: Record<keyof ReturnType<typeof answerOf>, unknown>[]): this {
    expect(this.results().map(answerOf)).toEqual(expected);
    return this;
  }
}
