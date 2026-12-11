import { LocalProgressRepository } from '../../../../src/adapters/local-progress-repository';
import { ProgressOwner } from '../../../../src/application/ports/progress-owner';
import type { HexCoord } from '../../../../src/domain/engine/geometry/hex-topology';
import { GameResult, ProgressRecord } from '../../../../src/domain/progress/progress-model';
import type { GameProgress } from '../../../../src/domain/progress/game-progress';
import { GameId } from '../../../../src/domain/shared/game-id';
import { Moves } from '../../../../src/domain/shared/moves';
import type { Score } from '../../../../src/domain/shared/score';
import type { MergeFactory } from '../../../../src/domain/variants/hexa-merge/merge-factory';
import { InMemoryKeyValueStore } from '../../adapters/in-memory-key-value-store';
import { gameUseCases, valueOf } from '../../application/game-use-cases';
import { RecordingPublisher } from '../../application/recording-publisher';
import { dataOf, gameEndedEventsIn } from '../../engine/game-ended';
import { delivered } from '../../engine/value-receiver';
import { seededRandom } from '../../engine/step-random';
import { firstValidMove } from '../../engine/variant-game';
import { mergeFactory, mergeStateOf } from '../../variants/hexa-merge/merge-game';
import { TestingApi } from '../testing-api';
import { saveProgressOver } from '../wiring/progress-wiring';
import { FIRST_MATCH } from './undo-move-testing-api';
import type { SavedProgress } from '../../../../src/application/progress/save-progress';

// The id of Hexa Merge, which `SaveProgress` takes from the composition root.
const MERGE = GameId.of('hexa-merge');

// The most turns of one Merge game on a hexagon of 2 rings. The game ends long before.
const MOST_TURNS = 500;

// One Merge game through the use cases, from its start to its `GameEnded` event.
// Each turn plays the first valid slide. With `undoOnce`, the game undoes the first slide
// that scores, once, and goes on. It gives the score before that slide, the score after it
// and the score after the undo, the final score of the event and the count of kept slides.
async function playToTheEnd(factory: MergeFactory<HexCoord>, undoOnce: boolean) {
  const events = new RecordingPublisher();
  const random = seededRandom(7);
  const { games, startGame, applyMove, undoMove } = gameUseCases(
    factory,
    events,
    undefined,
    random,
  );
  let score = valueOf(await startGame.execute({})).score;
  let kept = 0;
  let undone: { before: Score; after: Score; undone: Score } | undefined;
  for (let turn = 0; gameEndedEventsIn(events.events).length === 0; turn += 1) {
    if (turn === MOST_TURNS) throw new RangeError('The Merge game did not end.');
    const slide = firstValidMove(
      factory.createRules(),
      mergeStateOf(games.running().snapshot(), FIRST_MATCH),
    );
    const played = valueOf(await applyMove.execute({ move: slide }));
    kept += 1;
    if (
      undoOnce &&
      undone === undefined &&
      played.canUndo &&
      delivered(played.score) > delivered(score)
    ) {
      const back = valueOf(await undoMove.execute({}));
      undone = { before: score, after: played.score, undone: back.score };
      kept -= 1;
      score = back.score;
    } else {
      score = played.score;
    }
  }
  const [ended] = gameEndedEventsIn(events.events);
  return { undone, finalScore: dataOf(ended).finalScore, kept: Moves.of(kept) };
}

type Playthrough = Awaited<ReturnType<typeof playToTheEnd>>;

// The score that `SaveProgress` keeps after a Merge game with one undone slide (issue #495).
// The saved progress is real: a `LocalProgressRepository` over the in-memory store (APP-NFR-15).
export class MergeUndoneScoreTestingApi extends TestingApi<SavedProgress> {
  private readonly factory = mergeFactory();
  private readonly store = new InMemoryKeyValueStore();
  private withUndo: Playthrough | undefined;
  private withoutUndo: Playthrough | undefined;
  private progress: GameProgress | undefined;

  givenAGamePlayedToItsEndWithOneUndoneSlide(): this {
    return this.arrange(async () => {
      this.withUndo = await playToTheEnd(this.factory, true);
    });
  }

  // The same seed plays the same game with no undo.
  givenTheSameGamePlayedWithNoUndo(): this {
    return this.arrange(async () => {
      this.withoutUndo = await playToTheEnd(this.factory, false);
    });
  }

  async whenTheResultOfTheGameWithTheUndoIsSaved(): Promise<this> {
    await this.arranged();
    const save = saveProgressOver(
      new LocalProgressRepository(this.store),
      this.factory.createProgressModel(),
      MERGE,
    );
    const { finalScore, kept } = this.played(this.withUndo);
    return this.act(() =>
      save.execute(GameResult.of({ gameId: MERGE, score: finalScore, moves: kept })),
    );
  }

  // The undone slide scored, and the undo took its points back.
  thenTheUndoTookBackThePointsOfTheSlide(): this {
    const { undone } = this.played(this.withUndo);
    expect(delivered(undone!.after)).toBeGreaterThan(delivered(undone!.before));
    expect(undone?.undone).toEqual(undone?.before);
    return this;
  }

  thenBothGamesEndWithTheSameScoreAndMoves(): this {
    const withUndo = this.played(this.withUndo);
    const withoutUndo = this.played(this.withoutUndo);
    expect(withUndo.finalScore).toEqual(withoutUndo.finalScore);
    expect(withUndo.kept).toEqual(withoutUndo.kept);
    return this;
  }

  thenTheKeptRecordHasTheScoreOfTheGameWithNoUndo(): this {
    const { finalScore } = this.played(this.withoutUndo);
    expect(this.progress?.keeps(ProgressRecord.of({ gameId: MERGE, score: finalScore }))).toBe(
      true,
    );
    return this;
  }

  protected async observe(): Promise<void> {
    this.progress = await new LocalProgressRepository(this.store).load(
      ProgressOwner.anonymous,
      MERGE,
    );
  }

  private played(game: Playthrough | undefined): Playthrough {
    if (game === undefined) throw new RangeError('No given method played this game.');
    return game;
  }
}
