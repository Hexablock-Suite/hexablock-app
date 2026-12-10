import type { Result } from '../../../../src/application/result';
import { MatchId } from '../../../../src/domain/engine/match-id';
import { errorOf, valueOf } from '../../application/game-use-cases';
import { UnreadableGameRepositoryDouble } from '../../doubles/move-unreadable-games-double';
import { phaseShownBy } from '../../engine/phase-name';
import { firstValidMove } from '../../engine/variant-game';
import { linesFactory } from '../../variants/hexa-lines/lines-game';
import { mergeFactory, mergeStateOf } from '../../variants/hexa-merge/merge-game';
import { sortFactory } from '../../variants/hexa-sort/sort-game';
import { undoMoveOver } from '../wiring/play-wiring';
import { HistoryTestingApi, type Played } from './history-testing-api';

// The match of the first game that `gameUseCases()` starts: its generator counts from 1.
export const FIRST_MATCH = MatchId.of('match-1');

// `UndoMove` over a running game (issue #495). The first move of a game comes from the factory
// that built the game.
export class UndoMoveTestingApi extends HistoryTestingApi {
  private undo: (() => Promise<Result<Played>>) | undefined;
  private nextSlide: (() => unknown) | undefined;

  givenALinesGame(): this {
    return this.open(linesFactory());
  }

  givenASortGame(): this {
    return this.open(sortFactory());
  }

  givenAMergeGame(seed?: number): this {
    const factory = mergeFactory();
    this.nextSlide = () =>
      firstValidMove(
        factory.createRules(),
        mergeStateOf(this.opened().running().snapshot() as never, FIRST_MATCH),
      );
    return this.open(factory, factory, seed);
  }

  // The first valid slide of the running Merge game.
  givenAValidSlideIsPlayed(): this {
    return this.arrange(() => {
      if (this.nextSlide === undefined) throw new RangeError('No Merge game is open.');
      return this.play(this.nextSlide());
    });
  }

  givenAGameRepositoryThatCannotRead(): this {
    const useCase = undoMoveOver(new UnreadableGameRepositoryDouble());
    this.undo = () => useCase.execute({});
    return this;
  }

  whenAMoveIsUndone(): Promise<this> {
    return this.act(() => (this.undo ?? this.opened().undoMove)());
  }

  thenTheFirstTwoMovesFilledDifferentCells(): this {
    const [first, second] = this.appliedAnswers();
    expect(second.cells).not.toEqual(first.cells);
    return this;
  }

  // The answer equals the value that `expected` builds from the answer of the first move.
  thenTheAnswerAfterTheFirstMoveIs(expected: (afterFirst: Played) => unknown): this {
    expect(this.value()).toEqual(expected(this.appliedAnswers()[0]));
    return this;
  }

  thenTheRunningBoardHoldsTheCellsOfTheFirstMove(): this {
    expect(this.opened().running().snapshot().boardCopy().occupiedCells()).toEqual(
      this.appliedAnswers()[0].cells,
    );
    return this;
  }

  // The running game shows its phase through its answer to its first move.
  thenTheRunningPhaseIs(phase: string): this {
    const game = this.opened();
    expect(phaseShownBy(game.running(), game.firstMove() as never)).toBe(phase);
    return this;
  }

  thenTheAnswerIsTheStartWith(changes: Partial<Played>): this {
    expect(this.value()).toEqual({ ...this.startAnswer(), ...changes });
    return this;
  }

  thenTheAnswerHasTheFields(fields: string[]): this {
    expect(Object.keys(this.value()).sort()).toEqual(fields);
    return this;
  }

  // `canUndo`, `canRedo` and `hasUndo` of the answer.
  thenTheHistoryFlagsAre(flags: [boolean, boolean, boolean]): this {
    const { canUndo, canRedo, hasUndo } = this.value();
    expect([canUndo, canRedo, hasUndo]).toEqual(flags);
    return this;
  }

  thenNoFurtherUndoIsPossible(): this {
    expect(this.value().canUndo).toBe(false);
    return this;
  }

  thenTheLastGivenUndoAllowedNoFurtherUndo(): this {
    expect(this.undoneAnswers().at(-1)?.canUndo).toBe(false);
    return this;
  }

  // The first undo allows no further undo, and the second one fails with `code`.
  thenTheFirstUndoIsTheLastAndTheSecondFailsWith(code: string): this {
    const [first, second] = this.results();
    expect([valueOf(first).canUndo, errorOf(second).code]).toEqual([false, code]);
    return this;
  }
}
