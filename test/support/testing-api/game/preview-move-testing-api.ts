import type { MovePreview } from '../../../../src/application/game/preview-move';
import type { Result } from '../../../../src/application/result';
import { ElapsedTime } from '../../../../src/domain/shared/elapsed-time';
import { valueOf } from '../../application/game-use-cases';
import { UnreadableGameRepositoryDouble } from '../../doubles/move-unreadable-games-double';
import { ManualClock } from '../../engine/manual-clock';
import { squareTopology, type SquareCoord } from '../../engine/square-topology';
import { delivered } from '../../engine/value-receiver';
import { GameMoveMother } from '../../mothers/game-move-mother';
import { LinesMoveMother } from '../../mothers/move-lines-mother';
import { threeDominoFitFactory } from '../../variants/hexa-fit/fit-game';
import { linesFactory, linesState, timedLinesGame } from '../../variants/hexa-lines/lines-game';
import { TestingApi } from '../testing-api';
import { previewMoveOver } from '../wiring/play-wiring';
import { gameHandle, type GameHandle } from './game-handle';

// The Testing API of `PreviewMove` (#291). A manual clock times each game. The start, the pause and
// the read of the time run through their own use cases, and a refused one fails the test, so the
// answers that the test compares are the answers of `PreviewMove` only.
export class PreviewMoveTestingApi extends TestingApi<MovePreview<unknown>> {
  private readonly clock = new ManualClock();
  private game: GameHandle | undefined;
  private preview:
    | ((moves: readonly unknown[]) => Promise<Result<MovePreview<unknown>>>)
    | undefined;
  // The cells, the score and the phase of the game when the test read it.
  private reading: unknown[] | undefined;

  // A Fit level of one row of six cells and three dominoes, which no use case has started.
  givenAFitLevelOfThreeDominoes(): this {
    this.game = gameHandle(threeDominoFitFactory(this.clock));
    return this;
  }

  givenAStartedFitLevelOfThreeDominoes(): this {
    return this.givenAFitLevelOfThreeDominoes().arrange(
      async () => void valueOf(await this.handle().start()),
    );
  }

  // A started Lines game on a 3 × 3 square board with the spaces `filled` and three pieces of one
  // cell in the tray. The clock of the test times it, so a case reads that a preview starts none.
  givenAStartedLinesGameWith(...filled: SquareCoord[]): this {
    const handle = gameHandle(linesFactory());
    const { one } = LinesMoveMother;
    handle.repository.replace(
      timedLinesGame(
        linesState(squareTopology, 3, { filled, tray: [one(), one(), one()] }),
        this.clock,
      ),
    );
    this.game = handle;
    return this;
  }

  // The three dominoes fill the row of six cells, so the player wins and the game ends.
  givenTheThreeDominoesArePlaced(): this {
    return this.arrange(async () => {
      for (const move of [
        GameMoveMother.placeA(),
        GameMoveMother.placeB(),
        GameMoveMother.placeC(),
      ]) {
        valueOf(await this.handle().play(move));
      }
    });
  }

  givenAPausedGame(): this {
    return this.arrange(async () => void valueOf(await this.handle().pause()));
  }

  givenAGameRepositoryThatCannotRead(): this {
    const previewMove = previewMoveOver(new UnreadableGameRepositoryDouble());
    this.preview = (moves) => previewMove.execute({ moves });
    return this;
  }

  // Keeps the cells, the score and the phase of the running game, so a later step compares them.
  // It also takes the events that the game holds now, so a later step sees only new events.
  givenTheGameIsRead(): this {
    return this.arrange(() => {
      this.reading = this.handle().reading();
      this.handle().engine().takeEvents();
    });
  }

  whenTheMoveIsPreviewed(move: unknown): Promise<this> {
    return this.whenTheMovesAreAsked([move]);
  }

  // Previews `moves` in one request, in order.
  whenTheMovesAreAsked(moves: readonly unknown[]): Promise<this> {
    return this.act(() => (this.preview ?? this.handle().preview)(moves));
  }

  thenTheMoveIsAccepted(): this {
    return this.thenTheFirstAcceptedMoveIs(0);
  }

  // With no accepted move, the preview marks no cleared space either (#825).
  thenNoMoveIsAccepted(): this {
    return this.thenItSucceedsWith({ accepted: undefined, cleared: [] });
  }

  // The position in the request of the first move that the rules accept.
  thenTheFirstAcceptedMoveIs(position: number): this {
    expect(this.value().accepted).toBe(position);
    return this;
  }

  // The spaces that the accepted move would clear are exactly `spaces`, in any order (#825).
  // The keys are sorted with no dropped copy, so a space that the answer holds twice shows here.
  thenTheClearedSpacesAre(...spaces: SquareCoord[]): this {
    const keys = (list: readonly SquareCoord[]) =>
      list.map((at) => delivered(squareTopology.key(at))).sort();
    expect(keys(this.value().cleared as readonly SquareCoord[])).toEqual(keys(spaces));
    return this;
  }

  async whenTimePasses(ms: number): Promise<this> {
    await this.arranged();
    this.clock.advance(ms);
    return this;
  }

  thenTheGameIsAsItWasRead(): this {
    expect(this.handle().reading()).toEqual(this.reading);
    return this;
  }

  // The time of play of the level clock now. The clock starts with the first accepted turn.
  thenThePlayTimeIs(ms: number): this {
    expect(this.handle().engine().elapsedTime()).toEqual(ElapsedTime.ofMs(ms));
    return this;
  }

  // The game holds no event that it recorded after the read of the game.
  thenTheGameRecordedNoEvent(): this {
    expect(this.handle().engine().takeEvents()).toEqual([]);
    return this;
  }

  thenTheGameHasNoMoveToUndo(): this {
    expect(this.handle().engine().canUndo()).toBe(false);
    return this;
  }

  private handle(): GameHandle {
    if (this.game === undefined) throw new RangeError('The test chose no game.');
    return this.game;
  }
}
