/** @jest-environment node */
import { LocalProgressRepository } from '../../src/adapters/local-progress-repository';
import { LoadProgress } from '../../src/application/progress/load-progress';
import type { ProgressRepository } from '../../src/application/ports/progress-repository';
import { Result } from '../../src/application/result';
import { GameId } from '../../src/domain/shared/game-id';
import { GameProgress } from '../../src/domain/progress/game-progress';
import { LevelId } from '../../src/domain/progress/level-id';
import { ProgressRecord } from '../../src/domain/progress/progress-model';
import { Stars } from '../../src/domain/progress/stars';
import { Score } from '../../src/domain/shared/score';
import { InMemoryKeyValueStore } from '../support/adapters/in-memory-key-value-store';
import { saveIn } from '../support/adapters/saved-progress';
import { ProgressOwner } from '../../src/application/ports/progress-owner';

// `LoadProgress` reads the saved progress of one game (S3-16 in #151, issue #181, APP-FR-04).
// Since #519 it answers a plain read record of layer 2, `ProgressSummary`, and never the
// `GameProgress` of the repository. So the caller holds no object that can change the progress.
// The tests run the real `LocalProgressRepository` over the in-memory `KeyValueStore`, and
// a hand double for the repository that throws, as `list-achievements.test.ts` does.

const LINES = GameId.of('hexa-lines');

// The high score that a progress of Lines with `score` points keeps.
function highScoreOf(score: number): ProgressRecord {
  return ProgressRecord.of({ gameId: LINES, score: Score.of(score) });
}

describe('LoadProgress', () => {
  // Issue #519: the answer is a plain record with the score of the saved high score.
  it('should_return_a_read_record_with_the_saved_high_score_when_the_repository_keeps_one', async () => {
    const repository = new LocalProgressRepository(new InMemoryKeyValueStore());
    const progress = GameProgress.start(LINES);
    progress.recordScore(highScoreOf(36));
    await saveIn(repository, progress);

    const result = await new LoadProgress(repository).execute({ gameId: LINES });

    expect(result).toStrictEqual(Result.success({ highScore: Score.of(36) }));
  });

  // Issue #519: a saved progress with level results only, as in Hexa Fit, has no high score.
  it('should_return_a_read_record_with_no_high_score_when_the_saved_progress_keeps_only_level_results', async () => {
    const FIT = GameId.of('hexa-fit');
    const repository = new LocalProgressRepository(new InMemoryKeyValueStore());
    const progress = GameProgress.start(FIT);
    progress.recordLevel(
      ProgressRecord.of({
        gameId: FIT,
        score: Score.of(0),
        levelId: LevelId.of('fit-01'),
        stars: Stars.of(2),
      }),
    );
    await saveIn(repository, progress);

    const result = await new LoadProgress(repository).execute({ gameId: FIT });

    expect(result).toStrictEqual(Result.success({}));
  });

  // A game that the player never played has no saved progress, and the read is still a success.
  it('should_return_no_progress_when_the_game_has_none_saved', async () => {
    const repository = new LocalProgressRepository(new InMemoryKeyValueStore());

    const result = await new LoadProgress(repository).execute({ gameId: LINES });

    expect(result).toEqual(Result.success(undefined));
  });

  // Issue #410: the request names the game, as the request of `ListLevels` does.
  // So one `LoadProgress` reads the saved progress of every game.
  it('should_read_the_game_of_each_request_when_one_use_case_loads_two_games', async () => {
    const repository = new LocalProgressRepository(new InMemoryKeyValueStore());
    const progress = GameProgress.start(LINES);
    progress.recordScore(highScoreOf(36));
    await saveIn(repository, progress);
    const useCase = new LoadProgress(repository);

    const lines = await useCase.execute({ gameId: LINES });
    const merge = await useCase.execute({ gameId: GameId.of('hexa-merge') });

    expect(lines).toStrictEqual(Result.success({ highScore: Score.of(36) }));
    expect(merge).toEqual(Result.success(undefined));
  });

  it('should_fail_with_load_failed_when_the_progress_repository_throws', async () => {
    const broken: ProgressRepository = {
      load: () => Promise.reject(new Error('The store is gone.')),
      owner: () => Promise.resolve(ProgressOwner.anonymous),
      update: () => Promise.resolve(),
    };

    const result = await new LoadProgress(broken).execute({ gameId: LINES });

    expect(result.ok ? undefined : result.error.code).toBe('load-failed');
    expect(result.ok ? undefined : result.error.message).toBe('The store is gone.');
  });
});
