import type { Result } from '../../../../src/application/result';
import { Outcome } from '../../../../src/domain/engine/events/outcome';
import { ElapsedTime } from '../../../../src/domain/shared/elapsed-time';
import { valueOf } from '../../application/game-use-cases';
import { UnreadableGameRepositoryDouble } from '../../doubles/move-unreadable-games-double';
import { ManualClock } from '../../engine/manual-clock';
import { threeDominoFitFactory } from '../../variants/hexa-fit/fit-game';
import { linesFactory } from '../../variants/hexa-lines/lines-game';
import { TestingApi } from '../testing-api';
import { readPlayTimeOver } from '../wiring/play-wiring';
import { gameHandle, type GameHandle } from './game-handle';

type PlayTime = ElapsedTime | undefined;

// The Testing API of `ReadPlayTime` (#685). A manual clock times each game. The moves, the pause
// and the resume run through their own use cases, and a refused one fails the test, so the
// answers that the test compares are the answers of `ReadPlayTime` only.
export class ReadPlayTimeTestingApi extends TestingApi<PlayTime> {
  private readonly clock = new ManualClock();
  private game: GameHandle | undefined;
  private read: (() => Promise<Result<PlayTime>>) | undefined;
  private lastOutcome: Outcome | undefined;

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

  // Hexa Lines has no timer.
  givenAStartedLinesGame(): this {
    this.game = gameHandle(linesFactory());
    return this.arrange(async () => void valueOf(await this.handle().start()));
  }

  givenAPlayedMove(move: unknown): this {
    return this.arrange(async () => void (await this.played(move)));
  }

  givenAGameRepositoryThatCannotRead(): this {
    const readPlayTime = readPlayTimeOver(new UnreadableGameRepositoryDouble());
    this.read = () => readPlayTime.execute({});
    return this;
  }

  async whenTheMoveIsPlayed(move: unknown): Promise<this> {
    await this.arranged();
    await this.played(move);
    return this;
  }

  async whenTimePasses(ms: number): Promise<this> {
    await this.arranged();
    this.clock.advance(ms);
    return this;
  }

  async whenTheGameIsPaused(): Promise<this> {
    await this.arranged();
    valueOf(await this.handle().pause());
    return this;
  }

  async whenTheGameIsResumed(): Promise<this> {
    await this.arranged();
    valueOf(await this.handle().resume());
    return this;
  }

  whenThePlayTimeIsRead(): Promise<this> {
    return this.act(() => (this.read ?? this.handle().readPlayTime)());
  }

  // The time of play of every answer of `ReadPlayTime`, in call order.
  thenThePlayTimesAre(...ms: number[]): this {
    expect(this.results().map((result) => valueOf(result))).toEqual(
      ms.map((each) => ElapsedTime.ofMs(each)),
    );
    return this;
  }

  thenTheGameHasEnded(): this {
    expect(this.lastOutcome).toBe(Outcome.victory);
    return this;
  }

  private async played(move: unknown): Promise<void> {
    this.lastOutcome = valueOf(await this.handle().play(move)).outcome;
  }

  private handle(): GameHandle {
    if (this.game === undefined) throw new RangeError('The test chose no game.');
    return this.game;
  }
}
