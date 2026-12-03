/** @jest-environment node */
import { BundledLevelRepository } from '../../src/adapters/bundled-level-repository';
import { LocalProgressRepository } from '../../src/adapters/local-progress-repository';
import { SessionManager } from '../../src/adapters/session-manager';
import { SessionAspect } from '../../src/application/aspects/session-aspect';
import {
  FinishGame,
  type FinishedGame,
  type FinishGameRequest,
} from '../../src/application/game/finish-game';
import { ListLevels } from '../../src/application/levels/list-levels';
import { LoadProgress } from '../../src/application/progress/load-progress';
import { SaveProgress } from '../../src/application/progress/save-progress';
import { SyncProgress } from '../../src/application/progress/sync-progress';
import { SyncFailure, type ProgressGateway } from '../../src/application/ports/progress-gateway';
import { Session } from '../../src/application/ports/session';
import type { Result } from '../../src/application/result';
import { Outcome } from '../../src/domain/engine/events/outcome';
import { SquareGeometry } from '../../src/domain/engine/geometry/square-geometry';
import type { GameProgress } from '../../src/domain/progress/game-progress';
import { LevelId } from '../../src/domain/progress/level-id';
import { LevelStatus } from '../../src/domain/progress/level-status';
import { ProgressRecord } from '../../src/domain/progress/progress-model';
import { ElapsedTime } from '../../src/domain/shared/elapsed-time';
import { GameId } from '../../src/domain/shared/game-id';
import { Moves } from '../../src/domain/shared/moves';
import { Score } from '../../src/domain/shared/score';
import { TopologyId } from '../../src/domain/shared/topology-id';
import { fitLevelVariant } from '../../src/domain/variants/hexa-fit/fit-level-variant';
import { InMemoryKeyValueStore } from '../support/adapters/in-memory-key-value-store';
import { InMemorySecretStore } from '../support/adapters/in-memory-secret-store';
import { valueOf } from '../support/application/game-use-cases';
import { ManualClock } from '../support/engine/manual-clock';
import { contentOf } from '../support/engine/progress-content';
import { delivered } from '../support/engine/value-receiver';
import { linesFactory } from '../support/variants/hexa-lines/lines-game';

// Issue #518 (SAV-03, SAV-04, RES-01, RES-02, SYN-07): `FinishGame` ends a game. It decides what is
// saved, saves it through `SaveProgress`, answers what the player can do next and hands back the
// pending sync. The tests run the real use cases over the real local repository on a store in
// memory, the bundled levels of Fit on the square and the real session manager on a secure store
// in memory. Only the store, the secure store and the progress gateway of the backend are doubles.

const FIT = GameId.of('hexa-fit');
const LINES = GameId.of('hexa-lines');
const ADA = new Session('token-of-ada', '0b6f6a4e-1c2d-4e5f-8a9b-0c1d2e3f4a5b');

// A store whose writes reject once `failing` is set, as a full disk does.
class FullDisk extends InMemoryKeyValueStore {
  failing = false;
  override set(key: string, value: string): Promise<void> {
    if (this.failing) return Promise.reject(new Error('The disk is full.'));
    return super.set(key, value);
  }
}

// A progress gateway of the backend that records each sync and gives back the sent progress,
// or throws `failure`.
class RecordingGateway implements ProgressGateway {
  readonly sent: GameId[] = [];
  constructor(private readonly failure?: SyncFailure) {}
  sync(_session: Session, progress: GameProgress): Promise<GameProgress> {
    this.sent.push(contentOf(progress).gameId);
    if (this.failure !== undefined) return Promise.reject(this.failure);
    return Promise.resolve(progress);
  }
}

// `FinishGame` of `gameId` on the square, as the composition root builds it: the `SaveProgress`
// of each level takes the progress model of that level, and `SyncProgress` has its
// `SessionAspect`. With `session`, the player is signed in.
async function finishGameOf(
  gameId: GameId,
  options: { session?: Session; gateway?: RecordingGateway } = {},
) {
  const store = new FullDisk();
  const sessions = new SessionManager(new InMemorySecretStore());
  if (options.session !== undefined) await sessions.write(options.session);
  const progress = new LocalProgressRepository(store, sessions);
  const levels = new BundledLevelRepository();
  const listLevels = new ListLevels(levels, progress);
  const variant = fitLevelVariant(new SquareGeometry(), new ManualClock());
  const gateway = options.gateway ?? new RecordingGateway();
  const syncProgress = new SessionAspect(
    new SyncProgress(sessions, progress, progress, gateway),
    sessions,
    'optional',
  );
  const finishGame = new FinishGame(
    { gameId, figure: TopologyId.square, hasLevels: gameId.equals(FIT) },
    async (levelId) => {
      if (levelId === undefined) {
        return new SaveProgress(progress, linesFactory().createProgressModel(), gameId);
      }
      const definition = await levels.levelOf(gameId, levelId);
      if (definition === undefined) throw new RangeError('The game has no level with this id.');
      return new SaveProgress(
        progress,
        variant.factoryOf(definition).createProgressModel(),
        gameId,
      );
    },
    listLevels,
    syncProgress,
  );
  const saved = async () => valueOf(await new LoadProgress(progress).execute({ gameId }));
  const statusOf = async (levelId: string) => {
    const list = valueOf(await listLevels.execute({ gameId, figure: TopologyId.square }));
    return list.levels.find((summary) => delivered(summary.levelId) === levelId)?.status;
  };
  return { finishGame, store, sessions, gateway, saved, statusOf };
}

// The end of a game: a level game gives its level id, its moves and its time,
// and a game with no levels gives neither.
function ending(
  outcome: Outcome,
  score: number,
  level?: { levelId: string; moves: number; elapsedMs: number },
): FinishGameRequest {
  return {
    outcome,
    score: Score.of(score),
    ...(level === undefined
      ? {}
      : {
          levelId: LevelId.of(level.levelId),
          moves: Moves.of(level.moves),
          elapsedMs: ElapsedTime.ofMs(level.elapsedMs),
        }),
  };
}

const won = (levelId: string) => ending(Outcome.victory, 0, { levelId, moves: 2, elapsedMs: 1000 });
const lost = (levelId: string) =>
  ending(Outcome.gameOver, 0, { levelId, moves: 5, elapsedMs: 1000 });

// The text of the level id of the next level of `finished`, or the kind of its choice.
function choiceOf(finished: FinishedGame): string | undefined {
  const { choice } = finished;
  if (choice?.kind === 'next-level') return delivered(choice.levelId);
  return choice?.kind;
}

const codeOf = (result: Result<void>) => (result.ok ? undefined : result.error.code);

describe('FinishGame and the save (SAV-03, SAV-04)', () => {
  it('should_save_the_level_result_when_the_level_is_won', async () => {
    const { finishGame, saved, statusOf } = await finishGameOf(FIT);

    const finished = valueOf(await finishGame.execute(won('fit-square-01')));

    expect(finished.failure).toBeUndefined();
    expect((await saved())?.starsOf(LevelId.of('fit-square-01'))).toBeDefined();
    expect((await statusOf('fit-square-01'))?.equals(LevelStatus.completed)).toBe(true);
  });

  it('should_save_nothing_when_the_level_is_lost', async () => {
    const { finishGame, saved } = await finishGameOf(FIT);

    const finished = valueOf(await finishGame.execute(lost('fit-square-01')));

    expect(finished.failure).toBeUndefined();
    await expect(saved()).resolves.toBeUndefined();
  });

  it('should_save_the_score_when_a_game_with_no_levels_ends', async () => {
    const { finishGame, saved } = await finishGameOf(LINES);

    valueOf(await finishGame.execute(ending(Outcome.gameOver, 130)));
    valueOf(await finishGame.execute(ending(Outcome.victory, 240)));

    const progress = await saved();
    expect(progress).toBeDefined();
    const highScore = progress === undefined ? undefined : contentOf(progress).highScore;
    expect(highScore?.equals(ProgressRecord.of({ gameId: LINES, score: Score.of(240) }))).toBe(
      true,
    );
  });
});

describe('FinishGame and the next step of the player (RES-01, RES-02)', () => {
  it('should_answer_the_next_level_when_it_exists_and_is_open', async () => {
    const { finishGame } = await finishGameOf(FIT);

    const finished = valueOf(await finishGame.execute(won('fit-square-01')));

    expect(choiceOf(finished)).toBe('fit-square-02');
  });

  it('should_answer_no_next_level_when_the_won_level_is_the_last_one_of_the_figure', async () => {
    const { finishGame } = await finishGameOf(FIT);
    valueOf(await finishGame.execute(won('fit-square-01')));
    valueOf(await finishGame.execute(won('fit-square-02')));

    const finished = valueOf(await finishGame.execute(won('fit-square-03')));

    expect(finished.failure).toBeUndefined();
    expect(choiceOf(finished)).toBeUndefined();
  });

  // A failed save keeps the won level open, so the next level stays locked.
  it('should_answer_no_next_level_when_the_next_one_is_locked', async () => {
    const { finishGame, store, statusOf } = await finishGameOf(FIT);
    store.failing = true;

    const finished = valueOf(await finishGame.execute(won('fit-square-01')));

    expect((await statusOf('fit-square-02'))?.equals(LevelStatus.locked)).toBe(true);
    expect(choiceOf(finished)).toBeUndefined();
    expect(finished.failure?.code).toBe('save-failed');
  });

  it('should_offer_a_retry_of_the_same_level_when_a_level_is_lost', async () => {
    const { finishGame } = await finishGameOf(FIT);

    const finished = valueOf(await finishGame.execute(lost('fit-square-02')));

    expect(choiceOf(finished)).toBe('retry');
  });

  it('should_offer_a_new_start_when_a_game_with_no_levels_ends', async () => {
    const { finishGame } = await finishGameOf(LINES);

    const lostGame = valueOf(await finishGame.execute(ending(Outcome.gameOver, 130)));
    const wonGame = valueOf(await finishGame.execute(ending(Outcome.victory, 2048)));

    expect([choiceOf(lostGame), choiceOf(wonGame)]).toEqual(['new-start', 'new-start']);
  });
});

describe('FinishGame and the sync after the save (SYN-07)', () => {
  // The answer comes before the sync, so the screen shows the result first (#46).
  it('should_hand_back_a_pending_sync_when_a_save_succeeds', async () => {
    const { finishGame, gateway } = await finishGameOf(LINES, { session: ADA });

    const finished = valueOf(await finishGame.execute(ending(Outcome.gameOver, 130)));
    const sentBefore = [...gateway.sent];
    expect(finished.sync).toBeDefined();
    const answer = await finished.sync!();

    expect(sentBefore).toEqual([]);
    expect(answer.ok).toBe(true);
    expect(gateway.sent).toEqual([LINES]);
  });

  it('should_hand_back_no_sync_when_nothing_is_saved_or_the_save_fails', async () => {
    const lostLevel = await finishGameOf(FIT, { session: ADA });
    const fullDisk = await finishGameOf(LINES, { session: ADA });
    fullDisk.store.failing = true;

    const nothingSaved = valueOf(await lostLevel.finishGame.execute(lost('fit-square-01')));
    const failedSave = valueOf(await fullDisk.finishGame.execute(ending(Outcome.gameOver, 130)));

    expect(nothingSaved.sync).toBeUndefined();
    expect(failedSave.sync).toBeUndefined();
    expect(failedSave.failure?.code).toBe('save-failed');
    expect([...lostLevel.gateway.sent, ...fullDisk.gateway.sent]).toEqual([]);
  });

  it('should_answer_session_expired_when_the_pending_sync_gets_a_refused_token', async () => {
    const gateway = new RecordingGateway(
      new SyncFailure('session-expired', 'POST /v1/progress answered 401.'),
    );
    const { finishGame } = await finishGameOf(LINES, { session: ADA, gateway });

    const finished = valueOf(await finishGame.execute(ending(Outcome.gameOver, 130)));
    const answer = await finished.sync!();

    expect(codeOf(answer)).toBe('session-expired');
    expect(gateway.sent).toEqual([LINES]);
  });
});
