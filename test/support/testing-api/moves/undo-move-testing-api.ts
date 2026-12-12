import type { Result } from '../../../../src/application/result';
import { MatchId } from '../../../../src/domain/engine/match-id';
import { UnreadableGameRepositoryDouble } from '../../doubles/move-unreadable-games-double';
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

  givenPlayedMoves(moves: readonly unknown[]): this {
    moves.forEach((move) => this.givenAPlayedMove(move));
    return this;
  }

  givenUndoneMoves(count: number): this {
    for (let undone = 0; undone < count; undone += 1) this.givenAnUndoneMove();
    return this;
  }

  givenAGameRepositoryThatCannotRead(): this {
    const useCase = undoMoveOver(new UnreadableGameRepositoryDouble());
    this.undo = () => useCase.execute({});
    return this;
  }

  whenAMoveIsUndone(): Promise<this> {
    return this.act(() => (this.undo ?? this.opened().undoMove)());
  }

  // The answer is the answer of the start with `changes`. An extra field, such as the events or the
  // points of a turn, fails the case.
  thenTheAnswerIsTheStartWith(changes: Partial<Played>): this {
    expect(this.value()).toEqual({ ...this.startAnswer(), ...changes });
    return this;
  }

  thenNoFurtherUndoIsPossible(): this {
    expect(this.value().canUndo).toBe(false);
    return this;
  }
}
