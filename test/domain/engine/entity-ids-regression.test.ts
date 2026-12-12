import { BoardId } from '../../../src/domain/engine/board/board-id';
import { ElapsedTime } from '../../../src/domain/shared/elapsed-time';
import type { BoardState, SnapshotOf } from '../../../src/domain/engine/board/board-state';
import type { Cloneable } from '../../../src/domain/engine/cloneable';
import { GameFactory } from '../../../src/domain/engine/factory/game-factory';
import { GameStateId } from '../../../src/domain/engine/board/game-state-id';
import { MatchId } from '../../../src/domain/engine/match-id';
import type { MatchIdGenerator } from '../../../src/domain/engine/factory/match-id-generator';
import { Turns } from '../../../src/domain/engine/geometry/turns';
import type { IVariantFactory } from '../../../src/domain/engine/factory/variant-factory';
import { PlaceFitPiece } from '../../../src/domain/variants/hexa-fit/fit-move';
import { STATE_ID } from '../../support/engine/entity-ids';
import { gameIdOf } from '../../support/engine/variant-game';
import { ManualClock } from '../../support/engine/manual-clock';
import { CountingMatchIds, MATCH_ID } from '../../support/engine/match-id';
import { seededDraw } from '../../support/engine/step-random';
import { square } from '../../support/engine/square-topology';
import { A, fitFactory, threeDominoFitFactory } from '../../support/variants/hexa-fit/fit-game';
import { linesFactory } from '../../support/variants/hexa-lines/lines-game';
import { mergeFactory } from '../../support/variants/hexa-merge/merge-game';
import { sortFactory } from '../../support/variants/hexa-sort/sort-game';
import { playMove } from '../../support/engine/play-move';

// The regression probe of T18 (classes.md decisions 7 and 26). The verifier of the own ids
// wrote it. It plays games and pins two things at the public interface:
// - each game of one `GameFactory` gets its own state id and board id, and a clone keeps them;
// - the ids are local (issue #236, decision 52): the factory builds them from the `MatchId`,
//   so a match id generator that repeats an id gives two games with equal states.
// Since R8 `GameEngine.snapshot()` gives a photo (decision 34). The photo holds the two ids
// and a copy of the board, so the probe asks each photo whose state it shows where it compared
// two states. The photo keeps its ids private (issue #245), so the probe names the state id
// that it expects.

type AnyState<TCell, TCoord, TState> = BoardState<TCell, TCoord> & Cloneable<TState>;

// The first match of a counting match id generator, and the id of its state.
const FIRST_MATCH = MatchId.of('match-1');
const FIRST_STATE = GameStateId.of(FIRST_MATCH);

// A game factory of the variant with a counting match id generator, unless a test gives its own.
function gamesOf<TCell, TCoord, TMove, TState extends AnyState<TCell, TCoord, TState>>(
  variant: IVariantFactory<TCell, TCoord, TMove, TState, unknown>,
  matchIds: MatchIdGenerator = new CountingMatchIds(),
): GameFactory<TCell, TCoord, TMove, TState> {
  return new GameFactory(gameIdOf(variant), variant, matchIds);
}

// A copy of the state of a photo of the match `matchId`. A photo hands out no board (issue #234),
// so the probe builds the state of the photo again and asks that state for its copy.
function stateCopyOf<TCell, TCoord, TMove, TState extends AnyState<TCell, TCoord, TState>>(
  variant: IVariantFactory<TCell, TCoord, TMove, TState, unknown>,
  photo: SnapshotOf<TState>,
  matchId: MatchId,
): BoardState<TCell, TCoord> {
  const state = variant.createInitialState(
    matchId,
    GameStateId.of(matchId),
    BoardId.of(matchId),
    seededDraw(1),
  );
  state.restore(photo);
  return state.clone();
}

// The id facts of two games of one factory, in the order of `OWN_IDS`.
function idFactsOf<TCell, TCoord, TMove, TState extends AnyState<TCell, TCoord, TState>>(
  variant: IVariantFactory<TCell, TCoord, TMove, TState, unknown>,
): Record<string, boolean> {
  const games = gamesOf(variant);
  const first = games.createGame(seededDraw(1));
  const second = games.createGame(seededDraw(1));
  const firstState = first.snapshot();
  const secondState = second.snapshot();
  return {
    statesEqual: secondState.isPhotoOf(FIRST_STATE),
    boardsEqual: firstState.boardCopy().equals(secondState.boardCopy()),
    laterStateEqual: [firstState, first.snapshot()].every((photo) => photo.isPhotoOf(FIRST_STATE)),
    laterBoardEqual: firstState.boardCopy().equals(first.snapshot().boardCopy()),
    boardCloneEqual: stateCopyOf(variant, firstState, FIRST_MATCH)
      .snapshot()
      .boardCopy()
      .equals(firstState.boardCopy()),
    gamesEqual: first.equals(second),
  };
}

const OWN_IDS = {
  statesEqual: false,
  boardsEqual: false,
  laterStateEqual: true,
  laterBoardEqual: true,
  boardCloneEqual: true,
  gamesEqual: false,
};

describe('own ids of the board and the states (T18 probe)', () => {
  it('should_give_each_game_its_own_ids_when_one_factory_creates_two_games', () => {
    expect(idFactsOf(fitFactory())).toEqual(OWN_IDS);
    expect(idFactsOf(sortFactory())).toEqual(OWN_IDS);
    expect(idFactsOf(mergeFactory())).toEqual(OWN_IDS);
    expect(idFactsOf(linesFactory())).toEqual(OWN_IDS);
  });

  // The `MatchIdGenerator` is the only source of global identity (decision 52).
  // `GameFactory` does not check it, so a generator that repeats an id gives two equal games,
  // and their states and boards are equal too.
  it('should_give_equal_games_states_and_boards_when_the_match_id_generator_repeats_an_id', () => {
    const games = gamesOf(fitFactory(), { next: () => MATCH_ID });
    const first = games.createGame(seededDraw(1));
    const second = games.createGame(seededDraw(1));

    expect([
      first.equals(second),
      first.snapshot().isPhotoOf(STATE_ID) && second.snapshot().isPhotoOf(STATE_ID),
      first.snapshot().boardCopy().equals(second.snapshot().boardCopy()),
    ]).toEqual([true, true, true]);
  });

  // The root reads the time of play from its own timer, so two games keep separate times.
  it('should_keep_separate_times_when_two_games_share_one_clock', () => {
    const clock = new ManualClock();
    const games = gamesOf(threeDominoFitFactory(clock));
    const first = games.createGame(seededDraw(1));
    const second = games.createGame(seededDraw(1));

    playMove(first, new PlaceFitPiece(A, Turns.of(0), square(0, 0)));
    clock.advance(1_000);

    expect([first.elapsedTime(), second.elapsedTime()]).toEqual([
      ElapsedTime.ofMs(1_000),
      ElapsedTime.ofMs(0),
    ]);
  });
});
