import type { Result } from '../../../../src/application/result';
import { valueOf } from '../../application/game-use-cases';
import { UnreadableGameRepositoryDouble } from '../../doubles/move-unreadable-games-double';
import { pauseGameOver, resumeGameOver } from '../wiring/play-wiring';
import { HistoryTestingApi } from './history-testing-api';

// `PauseGame` and `ResumeGame` over a running game, then `ApplyMove` on it (#295, GEN-09).
// The pause and the resume answer no value, so their answers are kept apart from the answers of
// the moves.
export class PauseGameTestingApi extends HistoryTestingApi {
  private pause: (() => Promise<Result<void>>) | undefined;
  private resume: (() => Promise<Result<void>>) | undefined;
  private readonly pauseAnswers: Result<void>[] = [];

  givenAGameRepositoryThatCannotRead(): this {
    const games = new UnreadableGameRepositoryDouble();
    const pause = pauseGameOver(games);
    const resume = resumeGameOver(games);
    this.pause = () => pause.execute({});
    this.resume = () => resume.execute({});
    return this;
  }

  // The player resumes the game through `ResumeGame`. A refused resume fails the test.
  givenTheGameIsResumed(): this {
    return this.arrange(async () => valueOf(await this.opened().resumeGame()));
  }

  whenAMoveIsPlayed(move: unknown): Promise<this> {
    return this.act(() => this.opened().applyMove(move));
  }

  async whenTheGameIsPaused(): Promise<this> {
    await this.arranged();
    this.pauseAnswers.push(await (this.pause ?? this.opened().pauseGame)());
    return this;
  }

  async whenTheGameIsResumed(): Promise<this> {
    await this.arranged();
    this.pauseAnswers.push(await (this.resume ?? this.opened().resumeGame)());
    return this;
  }

  thenEveryPauseAndResumeSucceeds(): this {
    expect(this.pauseAnswers.map((answer) => answer.ok)).toEqual(this.pauseAnswers.map(() => true));
    expect(this.pauseAnswers.length).toBeGreaterThan(0);
    return this;
  }

  thenTheGameIsPaused(): this {
    expect(this.facts().phase).toBe('paused');
    return this;
  }

  // The code and the message of each failed pause or resume, in call order.
  thenThePauseAnswersFailWith(...failures: [string, string][]): this {
    expect(
      this.pauseAnswers.map((answer) =>
        answer.ok ? ['ok', ''] : [answer.error.code, answer.error.message],
      ),
    ).toEqual(failures);
    return this;
  }
}
