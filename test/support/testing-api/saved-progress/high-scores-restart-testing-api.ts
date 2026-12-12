import { LocalProgressRepository } from '../../../../src/adapters/local-progress-repository';
import type { ProgressSummary } from '../../../../src/application/progress/progress-summary';
import type { IProgressModel } from '../../../../src/domain/progress/progress-model';
import type { GameId } from '../../../../src/domain/shared/game-id';
import { Score } from '../../../../src/domain/shared/score';
import { InMemoryKeyValueStore } from '../../adapters/in-memory-key-value-store';
import { valueOf } from '../../application/game-use-cases';
import { ProgressMother } from '../../mothers/progress-mother';
import { TestingApi } from '../testing-api';
import { loadProgressOver, saveProgressOver } from '../wiring/progress-wiring';
import { HighScoreProgress } from '../../../../src/domain/progress/high-score-progress';

// One game with no levels and its progress model, as the variant factory gives it (decision 31).
export interface ScoredGame {
  readonly gameId: GameId;
  readonly model: IProgressModel;
}

// The game `gameId` with no levels and its `HighScoreProgress` model (issue #811).
export function scoredGameOf(gameId: GameId): ScoredGame {
  return { gameId, model: new HighScoreProgress() };
}

// The Testing API of the high scores across restarts (issue #495). Each save and each load is a
// new run of the app: it builds a new real repository over the same store in memory.
export class HighScoresRestartTestingApi extends TestingApi<ProgressSummary | undefined> {
  private readonly store = new InMemoryKeyValueStore();

  givenARunSaved({ gameId, model }: ScoredGame, score: number): this {
    return this.arrange(async () => {
      const save = saveProgressOver(new LocalProgressRepository(this.store), model, gameId);
      valueOf(await save.execute(ProgressMother.endlessResult(gameId, score)));
    });
  }

  whenARestartedRunLoads({ gameId }: ScoredGame): Promise<this> {
    const load = loadProgressOver(new LocalProgressRepository(this.store));
    return this.act(() => load.execute({ gameId }));
  }

  // The strict check: the loaded progress holds the high score and no other field.
  thenTheHighScoreIs(score: number): this {
    expect(this.value()).toStrictEqual({ highScore: Score.of(score) });
    return this;
  }
}
