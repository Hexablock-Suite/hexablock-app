import { LocalProgressRepository } from '../../../../src/adapters/local-progress-repository';
import type { ProgressSummary } from '../../../../src/application/progress/progress-summary';
import type { Result } from '../../../../src/application/result';
import { GameResult, type IProgressModel } from '../../../../src/domain/progress/progress-model';
import type { GameId } from '../../../../src/domain/shared/game-id';
import { Moves } from '../../../../src/domain/shared/moves';
import { Score } from '../../../../src/domain/shared/score';
import { InMemoryKeyValueStore } from '../../adapters/in-memory-key-value-store';
import { TestingApi } from '../testing-api';
import { loadProgressOver, saveProgressOver } from '../wiring/progress-wiring';
import type { SavedProgress } from '../../../../src/application/progress/save-progress';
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

// The result of one finished play with `score` points. A game with no levels has no level id,
// and its record keeps no moves (decision 61), so the count is irrelevant.
function resultOf(game: ScoredGame, score: number): GameResult {
  return GameResult.of({ gameId: game.gameId, score: Score.of(score), moves: Moves.of(0) });
}

type Loaded = Result<ProgressSummary | undefined>;

// The Testing API of the high scores across restarts (issue #495). Each save and each load is a
// new run of the app: it builds a new real repository over the same store in memory.
export class HighScoresRestartTestingApi extends TestingApi<SavedProgress> {
  private readonly store = new InMemoryKeyValueStore();
  private readonly loads = new Map<ScoredGame, Loaded>();

  givenARunSaved(game: ScoredGame, score: number): this {
    return this.arrange(async () => {
      await this.save(game, score);
    });
  }

  whenARunSaves(game: ScoredGame, score: number): Promise<this> {
    return this.act(() => this.save(game, score));
  }

  async whenARestartedRunLoads(game: ScoredGame): Promise<this> {
    await this.arranged();
    const repository = new LocalProgressRepository(this.store);
    this.loads.set(game, await loadProgressOver(repository).execute({ gameId: game.gameId }));
    return this;
  }

  thenTheSaveAnswersAre(...answers: Result<SavedProgress>[]): this {
    expect(this.results()).toEqual(answers);
    return this;
  }

  // The strict check: a missing field and a field with `undefined` differ.
  thenTheLoadOfIsExactly(game: ScoredGame, answer: Loaded): this {
    expect(this.loads.get(game)).toStrictEqual(answer);
    return this;
  }

  thenTheLoadOfIs(game: ScoredGame, answer: Loaded): this {
    expect(this.loads.get(game)).toEqual(answer);
    return this;
  }

  private save(game: ScoredGame, score: number): Promise<Result<SavedProgress>> {
    const repository = new LocalProgressRepository(this.store);
    return saveProgressOver(repository, game.model, game.gameId).execute(resultOf(game, score));
  }
}
