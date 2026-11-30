/** @jest-environment node */
import { ElapsedTime } from '../../../src/domain/shared/elapsed-time';
import { GameId } from '../../../src/domain/shared/game-id';
import { GameProgress } from '../../../src/domain/progress/game-progress';
import { HighScoreProgress } from '../../../src/domain/progress/high-score-progress';
import { LevelId } from '../../../src/domain/progress/level-id';
import {
  LevelProgress,
  type IStarsByMoves,
  type IStarsByMovesAndTime,
} from '../../../src/domain/progress/level-progress';
import { Moves } from '../../../src/domain/shared/moves';
import { GameResult, ProgressRecord } from '../../../src/domain/progress/progress-model';
import { Score } from '../../../src/domain/shared/score';
import { Stars } from '../../../src/domain/progress/stars';
import { contentOf, sameContent } from '../../support/engine/progress-content';

// The local progress of one game is one object with the high score and the best result
// of each level (S3-04, issue #156). A progress model records each result in it.
// The progress keeps the best record by the order of DS-4 and DS-12.

const gameId = GameId.of('fake-game');
const highScore = (score: number) => ProgressRecord.of({ gameId, score: Score.of(score) });
// The record of one play of the level `level`. A level with no timer gives no time.
const levelRecord = (level: string, stars: number, moves: number, ms?: number) =>
  ProgressRecord.of({
    gameId,
    score: Score.of(0),
    levelId: LevelId.of(level),
    stars: Stars.of(stars),
    moves: Moves.of(moves),
    elapsedMs: ms === undefined ? undefined : ElapsedTime.ofMs(ms),
  });

describe('GameProgress', () => {
  it('should_keep_the_higher_high_score_when_two_scores_are_recorded', () => {
    const progress = GameProgress.start(gameId);

    expect(progress.keeps(highScore(35))).toBe(false);
    progress.recordScore(highScore(35));
    progress.recordScore(highScore(36));
    progress.recordScore(highScore(20));

    expect(progress.keeps(highScore(36))).toBe(true);
    expect(progress.keeps(highScore(35))).toBe(false);
    expect(progress.keeps(highScore(20))).toBe(false);
  });

  it('should_keep_the_best_result_of_a_level_when_two_results_of_the_level_are_recorded', () => {
    const progress = GameProgress.start(gameId);

    progress.recordLevel(levelRecord('l1', 1, 9, 1000));
    progress.recordLevel(levelRecord('l1', 2, 30, 9000));
    expect(progress.keeps(levelRecord('l1', 2, 30, 9000))).toBe(true);
    expect(progress.keeps(levelRecord('l1', 1, 9, 1000))).toBe(false);

    // On equal stars, fewer moves win. On equal moves, less time wins (DS-4).
    progress.recordLevel(levelRecord('l1', 2, 20, 9000));
    progress.recordLevel(levelRecord('l1', 2, 20, 8000));
    expect(progress.keeps(levelRecord('l1', 2, 20, 8000))).toBe(true);
    expect(progress.keeps(levelRecord('l1', 2, 20, 9000))).toBe(false);
    expect(progress.keeps(levelRecord('l1', 2, 30, 9000))).toBe(false);

    // A worse result and a full tie keep the stored result (DS-12).
    progress.recordLevel(levelRecord('l1', 0, 5, 100));
    progress.recordLevel(levelRecord('l1', 2, 20, 8000));
    expect(progress.keeps(levelRecord('l1', 2, 20, 8000))).toBe(true);
    expect(progress.keeps(levelRecord('l1', 0, 5, 100))).toBe(false);
  });

  it('should_keep_one_result_per_level_when_results_of_two_levels_are_recorded', () => {
    const progress = GameProgress.start(gameId);

    progress.recordLevel(levelRecord('l1', 3, 10));
    progress.recordLevel(levelRecord('l2', 1, 40));
    progress.recordLevel(levelRecord('l2', 2, 50));

    expect(progress.keeps(levelRecord('l1', 3, 10))).toBe(true);
    expect(progress.keeps(levelRecord('l2', 2, 50))).toBe(true);
    expect(progress.keeps(levelRecord('l2', 1, 40))).toBe(false);
    // A level result is not the high score, and a high score is not a level result.
    expect(progress.keeps(highScore(0))).toBe(false);
  });

  // The fields are private. A repository of the edge receives them through `deliverTo()`
  // (issue #164), and the delivery returns nothing.
  it('should_deliver_the_game_id_the_high_score_and_each_level_result_when_a_receiver_takes_the_progress', () => {
    const progress = GameProgress.start(gameId);
    progress.recordLevel(levelRecord('l2', 1, 40));
    progress.recordScore(highScore(35));
    progress.recordLevel(levelRecord('l1', 3, 10, 2000));
    progress.recordLevel(levelRecord('l2', 2, 50));

    const content = contentOf(progress);

    expect(content.gameId.equals(gameId)).toBe(true);
    expect(content.highScore?.equals(highScore(35))).toBe(true);
    // One result per level, in the order of the first result of each level.
    expect(content.levels).toHaveLength(2);
    expect(content.levels[0].equals(levelRecord('l2', 2, 50))).toBe(true);
    expect(content.levels[1].equals(levelRecord('l1', 3, 10, 2000))).toBe(true);
    expect(progress.deliverTo({ receive: () => undefined })).toBeUndefined();
  });

  it('should_deliver_no_high_score_and_no_level_result_when_the_progress_is_new', () => {
    const content = contentOf(GameProgress.start(gameId));

    expect(content.gameId.equals(gameId)).toBe(true);
    expect(content.highScore).toBeUndefined();
    expect(content.levels).toEqual([]);
  });

  // The delivery gives a copy of the list, so a receiver cannot change the progress.
  it('should_keep_its_level_results_when_a_receiver_empties_the_delivered_list', () => {
    const progress = GameProgress.start(gameId);
    progress.recordLevel(levelRecord('l1', 3, 10));

    (contentOf(progress).levels as ProgressRecord[]).length = 0;

    expect(contentOf(progress).levels).toHaveLength(1);
    expect(progress.keeps(levelRecord('l1', 3, 10))).toBe(true);
  });

  // A progress is an entity (classes.md decision 52): its identity is the id of its game.
  it('should_equal_a_progress_of_the_same_game_when_they_keep_other_records', () => {
    const progress = GameProgress.start(gameId);
    progress.recordScore(highScore(5));

    expect(progress.equals(GameProgress.start(GameId.of('fake-game')))).toBe(true);
    expect(progress.equals(GameProgress.start(GameId.of('other-game')))).toBe(false);
  });

  // Issue #168: the list of levels asks the progress for the stars of each level.
  // A level won with zero stars keeps a result, so it gives `Stars.of(0)`.
  it('should_give_the_stars_of_the_best_result_of_a_level_when_the_progress_keeps_results_of_it', () => {
    const progress = GameProgress.start(gameId);

    progress.recordLevel(levelRecord('l1', 1, 9, 1000));
    progress.recordLevel(levelRecord('l1', 2, 30, 9000));
    progress.recordLevel(levelRecord('l2', 0, 50));

    expect(progress.starsOf(LevelId.of('l1'))?.equals(Stars.of(2))).toBe(true);
    expect(progress.starsOf(LevelId.of('l2'))?.equals(Stars.of(0))).toBe(true);
  });

  it('should_give_no_stars_when_the_progress_keeps_no_result_of_the_level', () => {
    const progress = GameProgress.start(gameId);
    progress.recordScore(highScore(36));
    progress.recordLevel(levelRecord('l1', 3, 9));

    expect(progress.starsOf(LevelId.of('l2'))).toBeUndefined();
    expect(GameProgress.start(gameId).starsOf(LevelId.of('l1'))).toBeUndefined();
  });

  // Issue #372: a progress keeps only the records of its own game (APP-FR-09).
  // A record of another game throws a RangeError, and the progress stays as it was.
  const otherGame = GameId.of('other-game');
  const refusal = new RangeError('A progress records only the results of its own game.');

  // A record with no level id, as in Lines and Merge, has a game too.
  it('should_throw_a_range_error_and_keep_the_progress_when_a_score_of_another_game_is_recorded', () => {
    const progress = GameProgress.start(gameId);
    progress.recordScore(highScore(35));
    const unchanged = GameProgress.start(gameId);
    unchanged.recordScore(highScore(35));
    const fresh = GameProgress.start(gameId);
    const otherScore = ProgressRecord.of({ gameId: otherGame, score: Score.of(90) });

    expect(() => progress.recordScore(otherScore)).toThrow(refusal);
    expect(() => fresh.recordScore(otherScore)).toThrow(refusal);

    expect(sameContent(progress, unchanged)).toBe(true);
    expect(sameContent(fresh, GameProgress.start(gameId))).toBe(true);
    expect(progress.keeps(otherScore)).toBe(false);
    expect(fresh.keeps(otherScore)).toBe(false);
  });

  it('should_throw_a_range_error_and_keep_the_progress_when_a_level_result_of_another_game_is_recorded', () => {
    const progress = GameProgress.start(gameId);
    progress.recordLevel(levelRecord('l1', 1, 9, 1000));
    const unchanged = GameProgress.start(gameId);
    unchanged.recordLevel(levelRecord('l1', 1, 9, 1000));
    const otherLevel = (level: string) =>
      ProgressRecord.of({
        gameId: otherGame,
        score: Score.of(0),
        levelId: LevelId.of(level),
        stars: Stars.of(3),
        moves: Moves.of(1),
        elapsedMs: ElapsedTime.ofMs(100),
      });
    const otherHighScore = ProgressRecord.of({ gameId: otherGame, score: Score.of(90) });

    // A better result of a stored level, a result of a new level, and a record with no level id.
    expect(() => progress.recordLevel(otherLevel('l1'))).toThrow(refusal);
    expect(() => progress.recordLevel(otherLevel('l2'))).toThrow(refusal);
    expect(() => progress.recordLevel(otherHighScore)).toThrow(refusal);

    expect(sameContent(progress, unchanged)).toBe(true);
    expect(progress.keeps(otherLevel('l1'))).toBe(false);
    expect(progress.starsOf(LevelId.of('l1'))?.equals(Stars.of(1))).toBe(true);
    expect(progress.starsOf(LevelId.of('l2'))).toBeUndefined();
  });

  // Issue #522: a level result has a level id and stars, and a high score has no level id.
  // No use case builds another record, so the tests give it to the progress.
  const withOneOfEach = () => {
    const progress = GameProgress.start(gameId);
    progress.recordScore(highScore(35));
    progress.recordLevel(levelRecord('l1', 1, 9, 1000));
    return progress;
  };
  const recordOf = (values: { levelId?: string; stars?: number }) =>
    ProgressRecord.of({
      gameId,
      score: Score.of(90),
      levelId: values.levelId === undefined ? undefined : LevelId.of(values.levelId),
      stars: values.stars === undefined ? undefined : Stars.of(values.stars),
    });

  it.each<{ levelId?: string; stars?: number }>([
    { stars: 3 },
    { levelId: 'l2' },
    { levelId: 'l1' },
    {},
  ])(
    'should_throw_a_range_error_and_keep_the_progress_when_a_level_result_has_no_level_id_or_no_stars',
    (values) => {
      const progress = withOneOfEach();
      const refused = recordOf(values);

      expect(() => progress.recordLevel(refused)).toThrow(
        new RangeError('A level result needs a level id and stars.'),
      );

      expect(sameContent(progress, withOneOfEach())).toBe(true);
      expect(progress.keeps(refused)).toBe(false);
    },
  );

  it.each<{ levelId?: string; stars?: number }>([{ levelId: 'l1', stars: 3 }, { levelId: 'l1' }])(
    'should_throw_a_range_error_and_keep_the_progress_when_a_high_score_has_a_level_id',
    (values) => {
      const progress = withOneOfEach();
      const fresh = GameProgress.start(gameId);
      const refused = recordOf(values);
      const refusal = new RangeError('A high score has no level id.');

      expect(() => progress.recordScore(refused)).toThrow(refusal);
      expect(() => fresh.recordScore(refused)).toThrow(refusal);

      expect(sameContent(progress, withOneOfEach())).toBe(true);
      expect(sameContent(fresh, GameProgress.start(gameId))).toBe(true);
      expect(progress.keeps(refused)).toBe(false);
    },
  );
});

// Done when of issue #156: a test records two results in each model, and the best one stays.
describe('HighScoreProgress', () => {
  const result = (score: number, moves: number) =>
    GameResult.of({ gameId, score: Score.of(score), moves: Moves.of(moves) });

  it('should_keep_the_higher_high_score_when_the_model_records_two_results', () => {
    const model = new HighScoreProgress();
    const higherLast = GameProgress.start(gameId);
    const higherFirst = GameProgress.start(gameId);

    model.record(result(35, 2), higherLast);
    model.record(result(36, 4), higherLast);
    model.record(result(36, 4), higherFirst);
    model.record(result(35, 2), higherFirst);

    for (const progress of [higherLast, higherFirst]) {
      expect(progress.keeps(highScore(36))).toBe(true);
      expect(progress.keeps(highScore(35))).toBe(false);
    }
  });
});

describe('LevelProgress', () => {
  // The star rule of a test level: three stars for 10 moves or fewer, and one star above.
  // The level has no time limit, so the time gives no star.
  class TenMovesForThreeStars implements IStarsByMoves {
    starsFor(moves: Moves): Stars {
      return moves.isFewerThan(Moves.of(11)) ? Stars.of(3) : Stars.of(1);
    }
  }
  // The star rule of a timed test level: two stars for 10 moves or fewer in 5 seconds or less,
  // one star for 10 moves or fewer in more time, and no star above 10 moves.
  class TenMovesInFiveSeconds implements IStarsByMovesAndTime {
    starsFor(moves: Moves, elapsedMs: ElapsedTime): Stars {
      if (Moves.of(10).isFewerThan(moves)) return Stars.of(0);
      return ElapsedTime.ofMs(5_000).isShorterThan(elapsedMs) ? Stars.of(1) : Stars.of(2);
    }
  }
  const result = (moves: number, ms: number) =>
    GameResult.of({
      gameId,
      score: Score.of(0),
      moves: Moves.of(moves),
      levelId: LevelId.of('l1'),
      elapsedMs: ElapsedTime.ofMs(ms),
    });

  it('should_keep_the_best_result_of_the_level_when_the_model_records_two_results', () => {
    const model = LevelProgress.byMoves(new TenMovesForThreeStars());
    const progress = GameProgress.start(gameId);

    // More stars win.
    model.record(result(8, 9000), progress);
    model.record(result(20, 1000), progress);
    expect(progress.keeps(levelRecord('l1', 3, 8, 9000))).toBe(true);
    expect(progress.keeps(levelRecord('l1', 1, 20, 1000))).toBe(false);

    // On equal stars, fewer moves win, and then less time.
    model.record(result(7, 9500), progress);
    model.record(result(7, 6000), progress);
    expect(progress.keeps(levelRecord('l1', 3, 7, 6000))).toBe(true);
    expect(progress.keeps(levelRecord('l1', 3, 7, 9500))).toBe(false);
    expect(progress.keeps(levelRecord('l1', 3, 8, 9000))).toBe(false);
  });

  // Issue #424: a timed level counts the stars by the moves and the time of the play.
  it('should_count_the_stars_by_the_moves_and_the_time_when_the_model_counts_a_timed_level', () => {
    const model = LevelProgress.byMovesAndTime(new TenMovesInFiveSeconds());
    const progress = GameProgress.start(gameId);

    model.record(result(10, 6_000), progress);
    expect(progress.keeps(levelRecord('l1', 1, 10, 6_000))).toBe(true);

    model.record(result(10, 5_000), progress);
    expect(progress.keeps(levelRecord('l1', 2, 10, 5_000))).toBe(true);
  });

  // A level with no timer gives the moves only, and its result keeps no time.
  it('should_count_the_stars_by_the_moves_only_when_the_model_counts_a_level_with_no_timer', () => {
    const model = LevelProgress.byMoves(new TenMovesForThreeStars());
    const progress = GameProgress.start(gameId);
    const untimed = GameResult.of({
      gameId,
      score: Score.of(0),
      moves: Moves.of(9),
      levelId: LevelId.of('l1'),
    });

    model.record(untimed, progress);

    expect(progress.keeps(levelRecord('l1', 3, 9))).toBe(true);
  });

  // A timed level always gives the time of the play, so a result with no time is a fault.
  it('should_throw_a_range_error_and_keep_the_progress_when_a_timed_level_counts_a_result_with_no_time', () => {
    const model = LevelProgress.byMovesAndTime(new TenMovesInFiveSeconds());
    const progress = GameProgress.start(gameId);
    const untimed = GameResult.of({
      gameId,
      score: Score.of(0),
      moves: Moves.of(4),
      levelId: LevelId.of('l1'),
    });

    expect(() => model.record(untimed, progress)).toThrow(
      new RangeError('A timed level counts its stars only with the time of the play.'),
    );
    expect(progress.starsOf(LevelId.of('l1'))).toBeUndefined();
  });

  // A `@ts-expect-error` line is a compile-time test: `pnpm typecheck` fails
  // when the line compiles, because then the directive is unused.
  it('should_reject_at_compile_time_when_a_timed_star_rule_counts_by_the_moves_only', () => {
    const models = [
      // @ts-expect-error A timed level needs the time of the play (issue #424).
      () => LevelProgress.byMoves(new TenMovesInFiveSeconds()),
      // @ts-expect-error The model has no public constructor: a factory picks the star rule.
      () => new LevelProgress(new TenMovesForThreeStars()),
    ];

    expect(models).toHaveLength(2);
  });
});
