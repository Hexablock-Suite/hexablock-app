/** @jest-environment node */
import { Score } from '../../../src/domain/shared/score';
import { HighScoreProgress } from '../../../src/domain/progress/high-score-progress';
import { LevelId } from '../../../src/domain/progress/level-id';
import { LevelProgress } from '../../../src/domain/progress/level-progress';
import { Moves } from '../../../src/domain/shared/moves';
import { Stars } from '../../../src/domain/progress/stars';
import { GameEngine } from '../../../src/domain/engine/turn/game-engine';
import type { GameEvent, GameEndedReceiver } from '../../../src/domain/engine/events/game-events';
import { GameId } from '../../../src/domain/shared/game-id';
import { GameProgress } from '../../../src/domain/progress/game-progress';
import type { MatchId } from '../../../src/domain/engine/match-id';
import type { Outcome } from '../../../src/domain/engine/events/outcome';
import {
  FixedListPieceSource,
  SeededPieceSource,
  type IPieceSource,
} from '../../../src/domain/engine/random/piece-source';
import { Seed } from '../../../src/domain/engine/random/seed';
import {
  GameResult,
  ProgressRecord,
  type IProgressModel,
} from '../../../src/domain/progress/progress-model';
import type { IScoringPolicy } from '../../../src/domain/engine/turn/scoring-policy';
import { fakeCell, type FakeCell } from '../../support/engine/fake-cell';
import {
  SourceRules,
  sourceState,
  type SourceSnapshot,
  type SourceState,
} from '../../support/engine/fake-game';
import { gameEndedEventsIn } from '../../support/engine/game-ended';
import { MATCH_ID } from '../../support/engine/match-id';
import { playMove } from '../../support/engine/play-move';

// APP-NFR-04: the piece source, the scoring policy and the progress model swap,
// and no engine file changes. The sources and the progress models are the real ones of the engine.
// The scoring policies are dummies that exist only in test/.
// No real scoring: the accepted rule of issue #59 (D22) has its own suite per variant.
// Each part runs through `GameEngine`: the source lives in the state that the engine
// copies, the engine calls the scoring, and a subscriber of the
// `GameEnded` event gives a `GameResult` to the progress model. The engine records the event,
// and the subscriber takes it after each move, as `ApplyMove` does (issue #233).
// The model records the result in the progress of the game (issue #156).

// Dummy scoring policies.
class OnePerMove implements IScoringPolicy<SourceState> {
  score(): Score {
    return Score.of(1);
  }
}

// The value of the cell that the move filled: the cell that `before` does not have.
class CellValue implements IScoringPolicy<SourceState> {
  score(before: SourceSnapshot, after: SourceSnapshot): Score {
    const placed = after
      .boardCopy()
      .occupiedCells()
      .find(([at]) => before.boardCopy().occupantAt(at) === undefined);
    return Score.of(placed?.[1].value ?? 0);
  }
}

// A progress model and the level that it records. A model of a game with no levels names no level.
// The subscriber puts the level id in each result.
type PlayedProgress = { readonly model: IProgressModel; readonly level?: LevelId };

const highScores: PlayedProgress = { model: new HighScoreProgress() };
// The star rule of this level gives three stars to every result.
const threeStars: PlayedProgress = {
  model: LevelProgress.byMoves({ starsFor: () => Stars.of(3) }),
  level: LevelId.of('fake-level'),
};

// A subscriber of the engine events. On `GameEnded` it builds a `GameResult`
// and records it in the progress of the game with the progress model.
// It counts the recorded results. The event delivers its data to the subscriber.
class ProgressSubscriber implements GameEndedReceiver {
  readonly progress = GameProgress.start(GameId.of('fake-game'));
  recorded = 0;

  constructor(
    private readonly played: PlayedProgress,
    private readonly moves: () => number,
  ) {}

  // Takes the events that the engine recorded.
  listen(events: readonly GameEvent[]): void {
    for (const event of gameEndedEventsIn(events)) event.deliverTo(this);
  }

  receive(gameId: GameId, _matchId: MatchId, _outcome: Outcome, finalScore: Score): void {
    const result = GameResult.of({
      gameId,
      score: finalScore,
      moves: Moves.of(this.moves()),
      levelId: this.played.level,
    });
    this.played.model.record(result, this.progress);
    this.recorded += 1;
  }
}

// The two kinds of source: the fixed list of a level, and the endless source of a seed.
const sources = {
  fixed_list: () => new FixedListPieceSource([fakeCell(1), fakeCell(2), fakeCell(3), fakeCell(4)]),
  seeded: () => new SeededPieceSource(Seed.of(1), () => fakeCell(9)),
};

// One function plays every combination: the engine code is the same for all of them.
function playGame(
  source: IPieceSource<FakeCell>,
  scoring: IScoringPolicy<SourceState>,
  progress: PlayedProgress,
) {
  let moves = 0;
  const subscriber = new ProgressSubscriber(progress, () => moves);
  const engine = new GameEngine(MATCH_ID, GameId.of('fake-game'), new SourceRules(), scoring);
  engine.start(sourceState(source));
  for (const at of sourceState(source).board.coordinates()) {
    // The count includes this move, because the subscriber takes the events after the move.
    moves += 1;
    playMove(engine, at);
    subscriber.listen(engine.takeEvents());
  }
  return {
    state: engine.snapshot(),
    progress: subscriber.progress,
    recorded: subscriber.recorded,
  };
}

describe('swapping the piece source, the scoring policy and the progress model', () => {
  it('should_place_the_pieces_of_each_source_when_the_source_is_swapped', () => {
    const fixedList = playGame(sources.fixed_list(), new OnePerMove(), highScores);
    const seeded = playGame(sources.seeded(), new OnePerMove(), highScores);

    expect(
      fixedList.state
        .boardCopy()
        .occupiedCells()
        .map(([, cell]) => cell.value),
    ).toEqual([1, 2, 3, 4]);
    expect(
      seeded.state
        .boardCopy()
        .occupiedCells()
        .map(([, cell]) => cell.value),
    ).toEqual([9, 9, 9, 9]);
  });

  it('should_give_the_score_of_each_policy_when_the_scoring_is_swapped', () => {
    const perMove = playGame(sources.fixed_list(), new OnePerMove(), highScores);
    const byValue = playGame(sources.fixed_list(), new CellValue(), highScores);

    expect(perMove.state.scoreSoFar()).toEqual(Score.of(4));
    expect(byValue.state.scoreSoFar()).toEqual(Score.of(1 + 2 + 3 + 4));
  });

  it('should_give_the_record_of_each_model_when_the_progress_model_is_swapped', () => {
    const byScore = playGame(sources.seeded(), new CellValue(), highScores);
    const byStars = playGame(sources.seeded(), new CellValue(), threeStars);
    const gameId = GameId.of('fake-game');

    expect(byScore.recorded).toBe(1);
    expect(byScore.progress.keeps(ProgressRecord.of({ gameId, score: Score.of(36) }))).toBe(true);
    expect(byStars.recorded).toBe(1);
    // The record of a level keeps the moves of the play too (issue #156).
    expect(
      byStars.progress.keeps(
        ProgressRecord.of({
          gameId,
          score: Score.of(36),
          levelId: LevelId.of('fake-level'),
          stars: Stars.of(3),
          moves: Moves.of(4),
        }),
      ),
    ).toBe(true);
  });
});
