/** @jest-environment node */
import { GameMoveMother } from '../support/mothers/game-move-mother';
import { square } from '../support/engine/square-topology';
import { FitAnswersTestingApi } from '../support/testing-api/game/fit-answers-testing-api';
import { StateIdentityTestingApi } from '../support/testing-api/game/state-identity-testing-api';
import { A, B, C } from '../support/variants/hexa-fit/fit-game';

// R7: the state of a game knows its match, and a game takes only a state of its own match
// (classes.md decisions 7 and 26). The use cases open the first game with the match id `match-1`.

describe('The match of the running state', () => {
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

// One Fit game, step by step: each case goes one action further than the case before it.
const place = GameMoveMother.fitDomino;
const started = () =>
  new FitAnswersTestingApi().givenAStartedFitLevelOfThreeDominoes().givenTimeHasPassed(1_000);
const withA = () => started().givenTheMoveIsPlayed(place(A, 0)).givenTimeHasPassed(2_000);
const withAAndB = () => withA().givenTheMoveIsPlayed(place(B, 2)).givenTimeHasPassed(3_000);
const withBUndone = () => withAAndB().givenTheLastMoveIsUndone().givenTimeHasPassed(4_000);

// The cells of the dominoes `pieces`, in a row from the left.
const cellsOf = (...pieces: (typeof A)[]) =>
  pieces.flatMap((piece, i) => [
    [square(2 * i, 0), piece] as const,
    [square(2 * i + 1, 0), piece] as const,
  ]);

const PLAYING = { score: 0, outcome: 'playing', canRedo: false };

describe('A Fit game through the use cases', () => {
  it('should_show_an_empty_board_and_no_time_when_the_fit_game_starts', async () => {
    const api = await new FitAnswersTestingApi()
      .givenAFitLevelOfThreeDominoes()
      .whenTheGameStarts();

    api.thenTheScreenReads({
      ...PLAYING,
      cells: [],
      canUndo: false,
      remaining: [A, B, C],
      placed: [],
      elapsedMs: 0,
    });
  });

  it('should_show_the_piece_and_no_time_when_the_first_fit_piece_is_placed', async () => {
    const api = await started().whenTheMoveIsPlayed(place(A, 0));

    api.thenTheScreenReads({
      ...PLAYING,
      cells: cellsOf(A),
      canUndo: true,
      remaining: [B, C],
      placed: [A],
      elapsedMs: 0,
    });
  });

  it('should_show_both_pieces_and_the_time_when_the_second_fit_piece_is_placed', async () => {
    const api = await withA().whenTheMoveIsPlayed(place(B, 2));

    api.thenTheScreenReads({
      ...PLAYING,
      cells: cellsOf(A, B),
      canUndo: true,
      remaining: [C],
      placed: [A, B],
      elapsedMs: 2_000,
    });
  });

  // Since #178 Fit redoes, so the undone move can be played again.
  it('should_take_the_piece_back_and_offer_a_redo_when_the_second_fit_piece_is_undone', async () => {
    const api = await withAAndB().whenTheLastMoveIsUndone();

    api.thenTheScreenReads({
      ...PLAYING,
      cells: cellsOf(A),
      canUndo: true,
      canRedo: true,
      remaining: [B, C],
      placed: [A],
      elapsedMs: 5_000,
    });
  });

  it('should_show_both_pieces_and_offer_no_redo_when_the_undone_fit_piece_is_placed_again', async () => {
    const api = await withBUndone().whenTheMoveIsPlayed(place(B, 2));

    api.thenTheScreenReads({
      ...PLAYING,
      cells: cellsOf(A, B),
      canUndo: true,
      remaining: [C],
      placed: [A, B],
      elapsedMs: 9_000,
    });
  });

  it('should_show_the_victory_and_offer_no_undo_when_the_last_fit_piece_is_placed', async () => {
    const api = await withBUndone()
      .givenTheMoveIsPlayed(place(B, 2))
      .whenTheMoveIsPlayed(place(C, 4));

    api.thenTheScreenReads({
      ...PLAYING,
      outcome: 'victory',
      cells: cellsOf(A, B, C),
      canUndo: false,
      remaining: [],
      placed: [A, B, C],
      elapsedMs: 9_000,
    });
  });
});
