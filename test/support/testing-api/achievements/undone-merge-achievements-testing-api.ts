import type { AchievementSummary } from '../../../../src/application/achievements/list-achievements';
import type { MoveResult } from '../../../../src/application/game/move-result';
import type { Result } from '../../../../src/application/result';
import { HexAxis } from '../../../../src/domain/engine/geometry/hex-topology';
import { CompositionRoot } from '../../../../src/infrastructure/composition-root';
import { InMemoryKeyValueStore } from '../../adapters/in-memory-key-value-store';
import { valueOf } from '../../application/game-use-cases';
import { RecordingLogger } from '../../application/recording-logger';
import { ManualClock } from '../../engine/manual-clock';
import { MergeMoveMother } from '../../mothers/move-merge-mother';
import type { HexMergeState } from '../../variants/hexa-merge/merge-game';
import { rootMergeGameThatStartsWith } from '../moves/merge-moves-testing-api';
import { TestingApi } from '../testing-api';

// The ids of the completed achievements of a success, or the code of a failure.
function completedOf(result: Result<AchievementSummary[]>): string[] | string {
  return result.ok
    ? result.value.filter(({ completed }) => completed).map(({ id }) => id)
    : result.error.code;
}

// The listener of the root saves each count after the move. The store keeps its values in
// memory, so every queued save ends before the next turn of the event loop.
function countsSaved(): Promise<void> {
  return new Promise((resolve) => setImmediate(resolve));
}

// The achievements of a Hexa Merge game of the composition root over a store in memory (ACH-07,
// issue #577). The root wires `ApplyMove`, `UndoMove`, the counter listener and
// `ListAchievements` over that store, so the Testing API doubles only the clock and the logger.
// The When part is the undo. After the slide of the Given part and after the undo, the Testing API
// lists the achievements through the root.
export class UndoneMergeAchievementsTestingApi extends TestingApi<
  MoveResult<unknown, unknown, unknown>
> {
  private readonly root = new CompositionRoot({
    clock: new ManualClock(),
    logger: new RecordingLogger(),
    store: new InMemoryKeyValueStore(),
  });
  private game: ReturnType<typeof rootMergeGameThatStartsWith> | undefined;
  private readonly completed: (string[] | string)[] = [];

  givenTheMergeGameOfTheRootThatStartsWith(chosen: HexMergeState): this {
    const game = rootMergeGameThatStartsWith(this.root, chosen);
    this.game = game;
    return this.arrange(async () => {
      valueOf(await game.startGame.execute({}));
    });
  }

  // The slide forward on the axis q of the Given part. A failure fails the test with its error code.
  givenAPlayedSlideForwardOnQ(): this {
    return this.arrange(async () => {
      const slide = MergeMoveMother.forward(HexAxis.q);
      valueOf(await this.mergeGame().applyMove.execute({ move: slide as never }));
      await this.listCompleted();
    });
  }

  whenTheSlideIsUndone(): Promise<this> {
    return this.act(
      () =>
        this.mergeGame().undoMove.execute({}) as Promise<
          Result<MoveResult<unknown, unknown, unknown>>
        >,
    );
  }

  // The completed achievements that the root listed after the slide and after the undo.
  thenTheCompletedAchievementsAre(...lists: (string[] | string)[]): this {
    expect(this.completed).toEqual(lists);
    return this;
  }

  protected override observe(): Promise<void> {
    return this.listCompleted();
  }

  private mergeGame(): ReturnType<typeof rootMergeGameThatStartsWith> {
    if (this.game === undefined) throw new RangeError('No given method opened a game.');
    return this.game;
  }

  private async listCompleted(): Promise<void> {
    await countsSaved();
    this.completed.push(completedOf(await this.root.listAchievements().execute({})));
  }
}
