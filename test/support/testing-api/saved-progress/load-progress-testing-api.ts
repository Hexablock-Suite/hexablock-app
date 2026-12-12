import { LocalProgressRepository } from '../../../../src/adapters/local-progress-repository';
import type { ProgressSummary } from '../../../../src/application/progress/progress-summary';
import { Result } from '../../../../src/application/result';
import type { GameProgress } from '../../../../src/domain/progress/game-progress';
import type { GameId } from '../../../../src/domain/shared/game-id';
import { Score } from '../../../../src/domain/shared/score';
import { InMemoryKeyValueStore } from '../../adapters/in-memory-key-value-store';
import { saveIn } from '../../adapters/saved-progress';
import { TestingApi } from '../testing-api';
import { loadProgressOver } from '../wiring/progress-wiring';
import { BrokenProgressRepository } from './broken-progress-repository';

// The Testing API of `LoadProgress` over the real local repository on a store in memory, or over
// a repository that throws (issue #495).
export class LoadProgressTestingApi extends TestingApi<ProgressSummary | undefined> {
  private readonly repository = new LocalProgressRepository(new InMemoryKeyValueStore());
  private loadProgress = loadProgressOver(this.repository);

  givenTheSavedProgress(progress: GameProgress): this {
    return this.arrange(() => saveIn(this.repository, progress));
  }

  givenAProgressStoreThatCannotBeRead(): this {
    this.loadProgress = loadProgressOver(new BrokenProgressRepository());
    return this;
  }

  whenTheProgressIsLoaded(gameId: GameId): Promise<this> {
    return this.act(() => this.loadProgress.execute({ gameId }));
  }

  // The strict check: a missing field and a field with `undefined` differ.
  thenTheAnswerIsExactly(answer: Result<ProgressSummary | undefined>): this {
    expect(this.result()).toStrictEqual(answer);
    return this;
  }

  // The answer is a plain record whose one field is the high score `points`.
  thenTheAnswerHoldsOnlyTheHighScore(points: number): this {
    return this.thenTheAnswerIsExactly(Result.success({ highScore: Score.of(points) }));
  }

  thenTheAnswerIs(answer: Result<ProgressSummary | undefined>): this {
    expect(this.result()).toEqual(answer);
    return this;
  }
}
