/** @jest-environment node */
import { Outcome } from '../../src/domain/engine/events/outcome';
import { ElapsedTime } from '../../src/domain/shared/elapsed-time';
import { Moves } from '../../src/domain/shared/moves';
import { starsOf } from '../../src/domain/progress/star-count';
import { Stars } from '../../src/domain/progress/stars';
import { FitPlay, FitStarThreshold } from '../../src/domain/variants/hexa-fit/fit-stars';
import { GameMoveMother } from '../support/mothers/game-move-mother';
import { LevelTimeTestingApi } from '../support/testing-api/game/level-time-testing-api';

// The time of a Hexa Fit level reaches the use cases and `GameResult` (issue 157, DS-5, DS-6).
// The path: `TimedRulesDecorator`, `GameEngine.elapsedTime()` and `MoveResult.elapsedMs`.

// One star threshold: at most `maxMoves` moves and at most `maxMs` milliseconds.
const star = (maxMoves: number, maxMs: number) =>
  FitStarThreshold.of({ maxMoves: Moves.of(maxMoves), maxElapsedMs: ElapsedTime.ofMs(maxMs) });

describe('The time of a Fit level', () => {
  it('should_give_the_expected_elapsed_ms_and_game_result_when_a_fake_clock_times_a_fit_level', async () => {
    const api = await new LevelTimeTestingApi().givenAFitLevelOfThreeDominoes().whenTheGameStarts();
    // The time before the first turn does not count.
    await api.whenTimePasses(9_000);

    await api.whenTheMoveIsPlayed(GameMoveMother.placeA());
    await api.whenTimePasses(2_000);
    await api.whenTheMoveIsPlayed(GameMoveMother.placeB());
    await api.whenTimePasses(3_000);
    await api.whenTheMoveIsPlayed(GameMoveMother.placeC());
    await api.whenTimePasses(60_000);

    api
      .thenTheElapsedTimesAre(0, 0, 2_000, 5_000)
      .thenTheTimeOfTheAnswerIsAnElapsedTime()
      .thenTheOutcomeIs(Outcome.victory)
      .thenTheGameTimeIs(5_000)
      .thenTheResultOfTheFitGameIs(3, 5_000);
    expect(
      starsOf(FitPlay.of({ moves: Moves.of(3), elapsedMs: ElapsedTime.ofMs(5_000) }), [
        star(3, 5_000),
        star(3, 4_999),
      ]),
    ).toEqual(Stars.of(1));
  });

  it('should_keep_the_clock_running_when_a_move_is_undone', async () => {
    const api = await new LevelTimeTestingApi()
      .givenAStartedFitLevelOfThreeDominoes()
      .whenTheMoveIsPlayed(GameMoveMother.placeA());
    await api.whenTimePasses(1_000);
    await api.whenTheMoveIsPlayed(GameMoveMother.placeB());
    await api.whenTimePasses(1_000);
    api.thenEveryCallSucceeds();

    await api.whenTheLastMoveIsUndone();
    // The undo takes the move back and leaves the time.
    api.thenTheAnswerTook(2_000).thenThePlacedPiecesAre('a');
    await api.whenTimePasses(1_000);
    await api.whenTheMoveIsPlayed(GameMoveMother.placeB());

    api.thenTheAnswerTook(3_000).thenTheGameCountsMoves(2);
  });

  it('should_start_the_level_clock_on_the_first_accepted_move_when_the_first_move_is_rejected', async () => {
    const api = await new LevelTimeTestingApi().givenAFitLevelOfThreeDominoes().whenTheGameStarts();

    await api.whenTheFirstMoveIsRejected();
    await api.whenTimePasses(9_000);
    await api.whenTheMoveIsPlayed(GameMoveMother.placeA());

    api.thenTheSecondCallFailsWith('move-rejected').thenTheAnswerTook(0).thenTheGameTimeIs(0);
  });

  it('should_give_no_elapsed_ms_field_when_lines_has_no_timer', async () => {
    const api = await new LevelTimeTestingApi().givenAStartedLinesGame();

    await api.whenTheFirstValidMoveIsPlayed();

    api.thenNoAnswerHasTheField('elapsedMs');
  });

  it('should_give_no_elapsed_ms_field_when_merge_has_no_timer', async () => {
    const api = await new LevelTimeTestingApi().givenAStartedMergeGame();

    await api.whenTheFirstValidMoveIsPlayed();

    api.thenNoAnswerHasTheField('elapsedMs');
  });
});

// Issue #46: the backend asks for the time of each level result (DS-5), so Sort times its levels
// with `LevelTimer`, as Fit does. Sort gives no star by time (D22).
describe('The time of a Sort level', () => {
  it('should_give_the_elapsed_ms_of_the_play_when_a_fake_clock_times_a_sort_level', async () => {
    const api = await new LevelTimeTestingApi().givenASortLevel().whenTheGameStarts();
    // The time before the first turn does not count.
    await api.whenTimePasses(9_000);

    await api.whenTheFirstValidMoveIsPlayed();
    await api.whenTimePasses(4_000);

    api.thenTheElapsedTimesAre(0, 0).thenTheGameTimeIs(4_000);
  });
});
