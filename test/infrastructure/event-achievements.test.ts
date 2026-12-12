/** @jest-environment node */
import { AchievementCounterListener } from '../../src/adapters/achievement-counter-listener';
import { GameEventBus } from '../../src/adapters/game-event-bus';
import { LocalAchievementCounterRepository } from '../../src/adapters/local-achievement-counter-repository';
import { LocalProgressRepository } from '../../src/adapters/local-progress-repository';
import { SessionManager } from '../../src/adapters/session-manager';
import type { AchievementSummary } from '../../src/application/achievements/list-achievements';
import type { Result } from '../../src/application/result';
import { hex, HexAxis } from '../../src/domain/engine/geometry/hex-topology';
import { GameId } from '../../src/domain/shared/game-id';
import { Outcome } from '../../src/domain/engine/events/outcome';
import { PlacePiece } from '../../src/domain/variants/hexa-lines/place-piece';
import { TrayPosition } from '../../src/domain/variants/hexa-lines/tray-position';
import { Slide, SlideSense } from '../../src/domain/variants/hexa-merge/slide';
import { LevelId } from '../../src/domain/progress/level-id';
import { PlaceStack } from '../../src/domain/variants/hexa-sort/place-stack';
import { TraySlot } from '../../src/domain/variants/hexa-sort/tray-slot';
import { CompositionRoot } from '../../src/infrastructure/composition-root';
import { InMemoryKeyValueStore } from '../support/adapters/in-memory-key-value-store';
import { flushPromises } from '../support/adapters/levels-api-double';
import { MemoryGameRepository, valueOf } from '../support/application/game-use-cases';
import { RecordingLogger } from '../support/application/recording-logger';
import { SecretStoreDouble } from '../support/doubles/secret-store-double';
import { ManualClock } from '../support/engine/manual-clock';
import { square, squareTopology } from '../support/engine/square-topology';
import { rootWithLevels } from '../support/infrastructure/root-with-levels';
import { LevelFileMother } from '../support/mothers/level-file-mother';
import { SessionMother } from '../support/mothers/session-mother';
import { countMoveEventOver } from '../support/testing-api/wiring/achievement-wiring';
import { applyMoveOver } from '../support/testing-api/wiring/play-wiring';
import { linesGame, linesState, piece } from '../support/variants/hexa-lines/lines-game';
import { mergeGame, mergeState } from '../support/variants/hexa-merge/merge-game';
import {
  placeFrom,
  row,
  sortGame,
  sortState,
  stack,
  tiles,
} from '../support/variants/hexa-sort/sort-game';

// Issue #364 (part 4 of #277): the four achievements of the move events. Games play through
// `ApplyMove` and a `GameEventBus` with `AchievementCounterListener`, which saves the counters over
// the store through `CountMoveEvent` (#557). The failed-save cases play through the composition
// root's public game use cases.

// A local store that refuses every write, as a full disk does.
class RefusingStore extends InMemoryKeyValueStore {
  override set(key: string, value: string): Promise<void> {
    if (key.startsWith('achievement-counters:')) {
      return Promise.reject(new Error('The store refuses the write.'));
    }
    return super.set(key, value);
  }
}

// A bus with the listener of the counters over `store`. The owner of the counters is the owner of
// `progress`, which is the player with no account by default (#467).
function counting(store: InMemoryKeyValueStore, progress = new LocalProgressRepository(store)) {
  const listener = new AchievementCounterListener(
    countMoveEventOver(new LocalAchievementCounterRepository(store), progress),
  );
  const bus = new GameEventBus();
  bus.subscribe(listener);
  return { listener, bus };
}

// Plays `move` on `engine` through `ApplyMove` and the bus of `store`, and waits for the saves.
async function playThrough(
  store: InMemoryKeyValueStore,
  engine: unknown,
  move: unknown,
  progress?: LocalProgressRepository,
) {
  const { listener, bus } = counting(store, progress);
  const games = new MemoryGameRepository();
  games.replace(engine as never);
  valueOf(await applyMoveOver(games, bus).execute({ move }));
  await listener.saved();
}

// The ids of the completed achievements that a new root over `store` lists.
async function completedOver(store: InMemoryKeyValueStore): Promise<string[] | string> {
  const root = new CompositionRoot({
    clock: new ManualClock(),
    logger: new RecordingLogger(),
    store,
  });
  return completedOf(await root.listAchievements().execute({}));
}

function completedOf(result: Result<AchievementSummary[]>): string[] | string {
  return result.ok
    ? result.value.filter(({ completed }) => completed).map(({ id }) => id)
    : result.error.code;
}

// A Lines placement that fills `filled` with the piece of the cells `cells` on (0, 0).
function linesPlay(filled: ReturnType<typeof square>[], cells: ReturnType<typeof square>[]) {
  return {
    engine: linesGame(
      linesState(squareTopology, 3, { filled, tray: [piece(...cells), piece(square(0, 0))] }),
    ).engine,
    move: new PlacePiece(TrayPosition.of(0), square(0, 0)),
  };
}

// A piece of two cells on (0, 0) and (1, 0) fills the row 0 and the columns 0 and 1: 3 lines.
const threeLines = () =>
  linesPlay(
    [square(2, 0), square(0, 1), square(1, 1), square(0, 2), square(1, 2)],
    [square(0, 0), square(1, 0)],
  );

// A piece of one cell on (0, 0) fills the row 0 and the column 0: 2 lines.
const twoLines = () =>
  linesPlay([square(1, 0), square(2, 0), square(0, 1), square(0, 2)], [square(0, 0)]);

// A Merge slide of two equal tiles of `value`: it makes one tile of twice the value.
const mergeOf = (value: number) => ({
  engine: mergeGame(
    mergeState(
      [
        [hex(-1, 0), value],
        [hex(0, 0), value],
      ],
      3,
    ),
  ).engine,
  move: Slide.of(HexAxis.q, SlideSense.forward),
});

// A Sort turn that clears one stack of six red tiles: one goal.
const oneSortGoal = () => ({
  engine: sortGame(
    sortState({
      board: row(2, [[square(0, 0), stack('green', ...tiles('red', 6))]]),
      offered: [stack(...tiles('red', 4)), stack('blue')],
    }),
  ),
  move: placeFrom(0, 1),
});

describe('CompositionRoot achievements of the move events', () => {
  // Issue #557 (ACH-10): a Sort turn clears a stack through the root, and the store refuses the
  // write of its goal. The invented `sort-01` needs one cleared stack.
  describe('a store that refuses the counters', () => {
    // Plays the three placements that clear the stack, and gives the answer of the last one.
    async function clearOneStack(logger: RecordingLogger) {
      const root = await rootWithLevels([LevelFileMother.invented('sort-01')], {
        logger,
        store: new RefusingStore(),
      });
      const { startGame, applyMove } = root.gameUseCases(GameId.of('hexa-sort'));
      valueOf(await startGame.execute({ levelId: LevelId.of('sort-01') }));
      valueOf(await applyMove.execute({ move: PlaceStack.on(TraySlot.of(0), hex(0, 0)) }));
      valueOf(await applyMove.execute({ move: PlaceStack.on(TraySlot.of(1), hex(1, 0)) }));
      const last = await applyMove.execute({ move: PlaceStack.on(TraySlot.of(2), hex(0, 1)) });
      await flushPromises();
      return last;
    }

    it('should_keep_the_move_successful_when_the_store_refuses_the_counters', async () => {
      const last = await clearOneStack(new RecordingLogger());

      expect(valueOf(last).outcome).toEqual(Outcome.victory);
    });

    it('should_log_the_failed_save_of_the_counters_when_the_store_refuses_them', async () => {
      const logger = new RecordingLogger();

      await clearOneStack(logger);

      expect(logger.entries.filter(({ useCase }) => useCase === 'CountMoveEvent')).toMatchObject([
        { outcome: 'failure', error: { code: 'save-failed' } },
      ]);
    });
  });

  // Issue #467 (ACH-11): the listener counts for the owner of the progress. The goal of a signed-in
  // player lands under the key of that player, and the key of the player with no account stays empty.
  it('should_count_for_the_owner_when_a_move_publishes_a_counted_event', async () => {
    const store = new InMemoryKeyValueStore();
    const sessions = new SessionManager(new SecretStoreDouble());
    await sessions.write(SessionMother.ada());
    const turn = oneSortGoal();

    await playThrough(store, turn.engine, turn.move, new LocalProgressRepository(store, sessions));

    await expect(
      store.get(`achievement-counters:${SessionMother.adaId()}:hexa-sort`),
    ).resolves.toBe('{"version":1,"best":0,"total":1}');
    await expect(store.get('achievement-counters:hexa-sort')).resolves.toBeUndefined();
  });

  // Each read of the achievements builds a new root over the store, so it reads them after a restart.
  it('should_keep_clear_3_lines_at_once_in_progress_when_a_placement_clears_2_lines', async () => {
    const store = new InMemoryKeyValueStore();
    const { engine, move } = twoLines();

    await playThrough(store, engine, move);

    expect(await completedOver(store)).toEqual([]);
  });

  it('should_complete_clear_3_lines_at_once_and_keep_it_after_a_restart_when_a_placement_clears_3_lines', async () => {
    const store = new InMemoryKeyValueStore();
    const { engine, move } = threeLines();

    await playThrough(store, engine, move);

    expect(await completedOver(store)).toEqual(['lines-combo']);
  });

  // A merge of two tiles of 64 makes 128, of 128 makes 256, and of 1024 makes 2048.
  it.each([
    [64, []],
    [128, ['merge-256']],
    [1024, ['merge-256', 'merge-2048']],
  ])(
    'should_complete_each_tile_that_a_merge_reaches_and_keep_it_after_a_restart_when_two_equal_tiles_merge',
    async (value, completed) => {
      const store = new InMemoryKeyValueStore();
      const { engine, move } = mergeOf(value);

      await playThrough(store, engine, move);

      expect(await completedOver(store)).toEqual(completed);
    },
  );

  // One Sort goal is one cleared stack (#361). The total adds the goals of every Sort game.
  it('should_complete_10_sort_goals_and_keep_it_after_a_restart_when_ten_sort_turns_clear_a_stack', async () => {
    const store = new InMemoryKeyValueStore();
    for (let game = 0; game < 9; game += 1) {
      const turn = oneSortGoal();
      await playThrough(store, turn.engine, turn.move);
    }
    const afterNine = await completedOver(store);

    const tenth = oneSortGoal();
    await playThrough(store, tenth.engine, tenth.move);

    expect(afterNine).toEqual([]);
    expect(await completedOver(store)).toEqual(['sort-goals']);
  });
});
