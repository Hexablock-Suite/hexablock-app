import { BundledLevelRepository } from '../../../../src/adapters/bundled-level-repository';
import { LocalProgressRepository } from '../../../../src/adapters/local-progress-repository';
import type { CountStarsRequest, StarTotal } from '../../../../src/application/levels/count-stars';
import type { ProgressRepository } from '../../../../src/application/ports/progress-repository';
import type { GameProgress } from '../../../../src/domain/progress/game-progress';
import { InMemoryKeyValueStore } from '../../adapters/in-memory-key-value-store';
import { saveIn } from '../../adapters/saved-progress';
import { delivered } from '../../engine/value-receiver';
import { LevelFileMother } from '../../mothers/level-file-mother';
import { BrokenProgressRepository } from '../saved-progress/broken-progress-repository';
import { TestingApi } from '../testing-api';
import { countStarsOver } from '../wiring/progress-wiring';

// The Testing API of `CountStars` (issue #712). It runs the real `BundledLevelRepository` over the
// invented level files of `LevelFileMother`, so no bundled level is read (#639), and the real
// local repository over a store in memory.
export class CountStarsTestingApi extends TestingApi<StarTotal> {
  private readonly progress = new LocalProgressRepository(new InMemoryKeyValueStore());
  private readonly levels = new BundledLevelRepository(LevelFileMother.inventedLevels());
  private countedProgress: ProgressRepository = this.progress;

  givenTheSavedProgress(progress: GameProgress): this {
    return this.arrange(() => saveIn(this.progress, progress));
  }

  givenAProgressStoreThatThrows(error: Error): this {
    this.countedProgress = new BrokenProgressRepository(error);
    return this;
  }

  whenTheStarsAreCounted(request: CountStarsRequest): Promise<this> {
    return this.act(() => countStarsOver(this.levels, this.countedProgress).execute(request));
  }

  // The total of each answer, in call order.
  thenTheTotalsAre(...totals: number[]): this {
    expect(
      this.results().map((result) =>
        result.ok ? delivered(result.value.stars) : result.error.code,
      ),
    ).toEqual(totals);
    return this;
  }
}
