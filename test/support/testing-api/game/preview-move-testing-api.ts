import type { MovePreview } from '../../../../src/application/game/preview-move';
import type { Result } from '../../../../src/application/result';
import { ElapsedTime } from '../../../../src/domain/shared/elapsed-time';
import { valueOf } from '../../application/game-use-cases';
import { UnreadableGameRepositoryDouble } from '../../doubles/move-unreadable-games-double';
import { ManualClock } from '../../engine/manual-clock';
import { GameMoveMother } from '../../mothers/game-move-mother';
import { threeDominoFitFactory } from '../../variants/hexa-fit/fit-game';
import { TestingApi } from '../testing-api';
import { previewMoveOver } from '../wiring/play-wiring';
import { gameHandle, type GameHandle } from './game-handle';

// The Testing API of `PreviewMove` (#291). A manual clock times each game. The start, the pause and
// the read of the time run through their own use cases, and a refused one fails the test, so the
// answers that the test compares are the answers of `PreviewMove` only.
export class PreviewMoveTestingApi extends TestingApi<MovePreview> {
  private readonly clock = new ManualClock();
  private game: GameHandle | undefined;
  private preview: ((moves: readonly unknown[]) => Promise<Result<MovePreview>>) | undefined;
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
  async whenTheGameIsRead(): Promise<this> {
    await this.arranged();
    this.reading = this.handle().reading();
    this.handle().engine().takeEvents();
    return this;
  }

  // Previews each move of `moves` in its own request. The answer of the last one is the answer of
  // the step.
  async whenTheMovesArePreviewed(moves: readonly unknown[]): Promise<this> {
    await this.arranged();
    for (const move of moves.slice(0, -1)) await this.handle().preview([move]);
    return this.whenTheMoveIsPreviewed(moves[moves.length - 1]);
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

  thenNoMoveIsAccepted(): this {
    return this.thenItSucceedsWith({ accepted: undefined });
  }

  // The position in the request of the first move that the rules accept.
  thenTheFirstAcceptedMoveIs(position: number): this {
    return this.thenItSucceedsWith({ accepted: position });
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
