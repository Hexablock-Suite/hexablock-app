import type { Result } from '../../../../src/application/result';
import { valueOf } from '../../application/game-use-cases';
import { UnreadableGameRepositoryDouble } from '../../doubles/move-unreadable-games-double';
import { linesFactory } from '../../variants/hexa-lines/lines-game';
import { mergeFactory } from '../../variants/hexa-merge/merge-game';
import { redoMoveOver } from '../wiring/play-wiring';
import { HistoryTestingApi, type Played } from './history-testing-api';

// `RedoMove` over a running game (issue #495). The first move of a Merge or Lines game comes
// from a new factory and the draw of the same seed.
export class RedoMoveTestingApi extends HistoryTestingApi {
  private redo: (() => Promise<Result<Played>>) | undefined;

  givenAMergeGame(seed: number): this {
    return this.open(mergeFactory(), mergeFactory(), seed);
  }

  givenALinesGame(): this {
    return this.open(linesFactory(), linesFactory());
  }

  givenAGameRepositoryThatCannotRead(): this {
    const useCase = redoMoveOver(new UnreadableGameRepositoryDouble());
    this.redo = () => useCase.execute({});
    return this;
  }

  whenAMoveIsRedone(): Promise<this> {
    return this.act(() => (this.redo ?? this.opened().redoMove)());
  }

  // The cells, `canUndo` and `canRedo` of the last undo of the Given part.
  thenTheLastGivenUndoShows(expected: {
    cells: unknown[];
    canUndo: boolean;
    canRedo: boolean;
  }): this {
    const undone = this.undoneAnswers().at(-1);
    expect([undone?.cells, undone?.canUndo, undone?.canRedo]).toEqual([
      expected.cells,
      expected.canUndo,
      expected.canRedo,
    ]);
    return this;
  }

  thenTheFirstRedoCanUndoAndRedo(): this {
    const first = valueOf(this.results()[0]);
    expect([first.canUndo, first.canRedo]).toEqual([true, true]);
    return this;
  }

  thenTheRedosRestoreEachMoveInOrder(): this {
    const [firstRedo, secondRedo] = this.results().map(valueOf);
    const [firstMove, secondMove] = this.appliedAnswers();
    expect([firstRedo.cells, firstRedo.canUndo, firstRedo.canRedo]).toEqual([
      firstMove.cells,
      true,
      true,
    ]);
    expect([secondRedo.cells, secondRedo.canUndo, secondRedo.canRedo]).toEqual([
      secondMove.cells,
      true,
      false,
    ]);
    return this;
  }

  // A redo carries no events (#189) and no points of a turn (#294), so both are left out.
  thenTheAnswerIsThatOfTheLastMove(): this {
    const { events: _events, points: _points, ...move } = this.appliedAnswers().at(-1)!;
    expect(this.value()).toEqual(move);
    return this;
  }

  // The last move of the Given part recorded events, so a second play of it would record them again.
  thenTheLastGivenMoveRecordedEvents(): this {
    expect(this.appliedAnswers().at(-1)?.events?.length).toBeGreaterThan(0);
    return this;
  }

  // `ApplyMove` took the events of the Given part, so the game holds only what came after it.
  thenTheRedoRecordedNoEvent(): this {
    expect(this.opened().running().takeEvents()).toEqual([]);
    return this;
  }

  protected facts() {
    const engine = this.opened().running();
    return { ...super.facts(), canUndo: engine.canUndo(), canRedo: engine.canRedo() };
  }
}
