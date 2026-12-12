import type { AchievementSummary } from '../../../../src/application/achievements/list-achievements';
import type { MoveResult } from '../../../../src/application/game/move-result';
import type { Result } from '../../../../src/application/result';
import { HexAxis } from '../../../../src/domain/engine/geometry/hex-topology';
import {
  CompositionRoot,
  type GameUseCases,
} from '../../../../src/infrastructure/composition-root';
import { InMemoryKeyValueStore } from '../../adapters/in-memory-key-value-store';
import { valueOf } from '../../application/game-use-cases';
import { RecordingLogger } from '../../application/recording-logger';
import { ManualClock } from '../../engine/manual-clock';
import { GameIdMother } from '../../mothers/game-id-mother';
import { MergeMoveMother } from '../../mothers/move-merge-mother';
import { continueMergeGame } from '../moves/merge-moves-testing-api';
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
// After the When part, a slide or its undo, the Testing API lists the achievements through the root.
export class UndoneMergeAchievementsTestingApi extends TestingApi<
  MoveResult<unknown, unknown, unknown>
> {
  private readonly store = new InMemoryKeyValueStore();
  private readonly root = new CompositionRoot({
    clock: new ManualClock(),
    logger: new RecordingLogger(),
    store: this.store,
  });
  private completed: string[] | string | undefined;

  // The Hexa Merge game of the root continues the saved game `record`. A continued game counts
  // nothing for the achievements (SAV-10), so only the next slides count.
  givenTheSavedMergeGame(record: string): this {
    return this.arrange(() => continueMergeGame(this.root, this.store, record));
  }

  // The slide forward on the axis q of the Given part. A failure fails the test with its error code.
  givenAPlayedSlideForwardOnQ(): this {
    return this.arrange(async () => {
      valueOf(await this.slideForwardOnQ());
      await countsSaved();
    });
  }

  whenASlideForwardOnQIsPlayed(): Promise<this> {
    return this.act(() => this.slideForwardOnQ());
  }

  whenTheSlideIsUndone(): Promise<this> {
    return this.act(() => this.mergeGame().undoMove.execute({}));
  }

  // The completed achievements that the root lists after the When part.
  thenTheCompletedAchievementsAre(ids: string[]): this {
    expect(this.completed).toEqual(ids);
    return this;
  }

  protected override async observe(): Promise<void> {
    await countsSaved();
    this.completed = completedOf(await this.root.listAchievements().execute({}));
  }

  private slideForwardOnQ(): Promise<Result<MoveResult<unknown, unknown, unknown>>> {
    return this.mergeGame().applyMove.execute({ move: MergeMoveMother.forward(HexAxis.q) });
  }

  private mergeGame(): GameUseCases {
    return this.root.gameUseCases(GameIdMother.merge());
  }
}
