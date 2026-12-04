/** @jest-environment node */
import { Outcome } from '../../src/domain/engine/events/outcome';
import { ElapsedTime } from '../../src/domain/shared/elapsed-time';
import { Score } from '../../src/domain/shared/score';
import { GameMoveMother } from '../support/mothers/game-move-mother';
import { square } from '../support/engine/square-topology';
import { FitAnswersTestingApi } from '../support/testing-api/game/fit-answers-testing-api';
import { StateIdentityTestingApi } from '../support/testing-api/game/state-identity-testing-api';
import { A, B, C } from '../support/variants/hexa-fit/fit-game';

// R7: the state of a game and its board are entities (classes.md decisions 7 and 26).
// The state has its own `GameStateId` and knows its match. The board has its own `BoardId`.
// A move, an undo and a Merge slide change the state, and never its identity.
// The use cases open the first game with the match id `match-1`. The ids of its state
// and of its board are local: `GameFactory` builds them from that match id (issue #236).

const KEPT = {
  ofTheMatch: true,
  ofAnotherMatch: false,
  sameState: true,
  anotherState: false,
  sameBoard: true,
  anotherBoard: false,
};

describe('The identity of the running state', () => {
  it('should_keep_the_state_of_its_match_and_its_board_when_a_move_is_applied_and_undone', async () => {
    const api = await new StateIdentityTestingApi().whenEachVariantStartsPlaysAndUndoes();

    api.thenTheRunsShow({
      lines: { started: KEPT, moved: KEPT, undone: undefined },
      fit: { started: KEPT, moved: KEPT, undone: KEPT },
      sort: { started: KEPT, moved: KEPT, undone: undefined },
      merge: { started: KEPT, moved: KEPT, undone: KEPT },
    });
  });

  it('should_keep_the_identity_of_the_merge_state_when_each_slide_is_applied', async () => {
    const api = await new StateIdentityTestingApi()
      .givenAStartedMergeGame(7)
      .whenFiveSlidesAreApplied();

    api.thenEachSlideShows(KEPT, KEPT, KEPT, KEPT, KEPT);
  });

  it('should_throw_a_range_error_and_keep_the_game_when_a_state_of_another_match_starts_it', async () => {
    const api = await new StateIdentityTestingApi()
      .givenAStartedLinesGame()
      .whenAStateOfAnotherMatchStartsTheEngine();

    api
      .thenTheEngineThrows(new RangeError('The first state belongs to another match.'))
      .thenTheBoardIsKept()
      .thenTheGameKeepsItsMatch();
  });
});

// Done when of issue #236: the local ids change no answer of a Fit game.
// The expected answers are the answers of the code before #236, written out as values.
describe('A Fit game through the use cases', () => {
  it('should_give_the_same_answers_as_before_when_a_fit_game_starts_plays_and_undoes', async () => {
    const place = GameMoveMother.fitDomino;

    const api = await new FitAnswersTestingApi()
      .givenAFitLevelOfThreeDominoes()
      .whenTheGameStarts();
    await api.whenTimePasses(1_000);
    await api.whenTheMoveIsPlayed(place(A, 0));
    await api.whenTimePasses(2_000);
    await api.whenTheMoveIsPlayed(place(B, 2));
    await api.whenTimePasses(3_000);
    await api.whenTheLastMoveIsUndone();
    await api.whenTimePasses(4_000);
    await api.whenTheMoveIsPlayed(place(B, 2));
    await api.whenTheMoveIsPlayed(place(C, 4));

    const cellsOf = (...pieces: (typeof A)[]) =>
      pieces.flatMap((piece, i) => [
        [square(2 * i, 0), piece],
        [square(2 * i + 1, 0), piece],
      ]);
    const playing = { score: Score.of(0), outcome: Outcome.playing, canRedo: false };
    api.thenTheScreenReads(
      {
        ...playing,
        cells: [],
        canUndo: false,
        remaining: [A, B, C],
        placed: [],
        elapsedMs: ElapsedTime.ofMs(0),
      },
      {
        ...playing,
        cells: cellsOf(A),
        canUndo: true,
        remaining: [B, C],
        placed: [A],
        elapsedMs: ElapsedTime.ofMs(0),
      },
      {
        ...playing,
        cells: cellsOf(A, B),
        canUndo: true,
        remaining: [C],
        placed: [A, B],
        elapsedMs: ElapsedTime.ofMs(2_000),
      },
      // Since #178 Fit redoes, so the undone move can be played again.
      {
        ...playing,
        cells: cellsOf(A),
        canUndo: true,
        canRedo: true,
        remaining: [B, C],
        placed: [A],
        elapsedMs: ElapsedTime.ofMs(5_000),
      },
      {
        ...playing,
        cells: cellsOf(A, B),
        canUndo: true,
        remaining: [C],
        placed: [A, B],
        elapsedMs: ElapsedTime.ofMs(9_000),
      },
      {
        ...playing,
        outcome: Outcome.victory,
        cells: cellsOf(A, B, C),
        canUndo: false,
        remaining: [],
        placed: [A, B, C],
        elapsedMs: ElapsedTime.ofMs(9_000),
      },
    );
  });
});
