import { BundledLevelRepository } from '../../../../src/adapters/bundled-level-repository';
import { LocalProgressRepository } from '../../../../src/adapters/local-progress-repository';
import { ProgressOwner } from '../../../../src/application/ports/progress-owner';
import type { Result } from '../../../../src/application/result';
import type { GameProgress } from '../../../../src/domain/progress/game-progress';
import type { LevelDefinition } from '../../../../src/domain/progress/level-definition';
import { LevelId } from '../../../../src/domain/progress/level-id';
import {
  GameResult,
  ProgressRecord,
  type IProgressModel,
} from '../../../../src/domain/progress/progress-model';
import { Stars } from '../../../../src/domain/progress/stars';
import { ElapsedTime } from '../../../../src/domain/shared/elapsed-time';
import type { GameId } from '../../../../src/domain/shared/game-id';
import { Moves } from '../../../../src/domain/shared/moves';
import { Score } from '../../../../src/domain/shared/score';
import { TopologyId } from '../../../../src/domain/shared/topology-id';
import { InMemoryKeyValueStore } from '../../adapters/in-memory-key-value-store';
import { delivered } from '../../engine/value-receiver';
import { LevelFileMother } from '../../mothers/level-file-mother';
import { rowOf, type Row } from '../levels/level-rows';
import { TestingApi } from '../testing-api';
import { listLevelsOver, saveProgressOver } from '../wiring/progress-wiring';
import type { SavedProgress } from '../../../../src/application/progress/save-progress';

// One play of a level: its moves, its time for a timed level, and the stars that the
// thresholds of the level file give to it.
export interface Play {
  readonly moves: number;
  readonly ms?: number;
  readonly stars: number;
}

// One game with levels. `best` is a play of the first level. Each play of `worse` is worse
// than `best` by the order of DS-4: fewer stars, or equal stars and more moves,
// or equal moves and more time. The last play of `worse` wins fewer stars.
export interface LevelGame {
  readonly gameId: GameId;
  // The first two invented levels of the game.
  readonly levelIds: readonly [string, string];
  // The progress model of the level of `definition`. The factory of the level gives it,
  // so the model counts the stars with the thresholds of the level file.
  readonly modelOf: (definition: LevelDefinition) => IProgressModel;
  readonly best: Play;
  readonly worse: readonly Play[];
}

// The result of `play` on the first level of `game`.
function resultOf(game: LevelGame, play: Play): GameResult {
  return GameResult.of({
    gameId: game.gameId,
    score: Score.of(0),
    moves: Moves.of(play.moves),
    levelId: LevelId.of(game.levelIds[0]),
    elapsedMs: play.ms === undefined ? undefined : ElapsedTime.ofMs(play.ms),
  });
}

// The record that the progress of `game` keeps for `play` on its first level.
function recordOf(game: LevelGame, play: Play): ProgressRecord {
  return ProgressRecord.of({
    gameId: game.gameId,
    score: Score.of(0),
    levelId: LevelId.of(game.levelIds[0]),
    stars: Stars.of(play.stars),
    moves: Moves.of(play.moves),
    elapsedMs: play.ms === undefined ? undefined : ElapsedTime.ofMs(play.ms),
  });
}

// The objects of one run of the app for `game` over the device storage `store`.
// Each call builds new repositories, so a second call is a restart.
function runOf(game: LevelGame, store: InMemoryKeyValueStore) {
  const levels = new BundledLevelRepository(LevelFileMother.inventedLevels());
  const progress = new LocalProgressRepository(store);
  return {
    progress,
    // Saves `play` of the first level with `SaveProgress` and the progress model of that level.
    async save(play: Play): Promise<Result<SavedProgress>> {
      const first = LevelId.of(game.levelIds[0]);
      const level = (await levels.list(game.gameId)).find((each) => each.levelId().equals(first));
      if (level === undefined) throw new RangeError('No level file holds the first level.');
      const save = saveProgressOver(progress, game.modelOf(level), game.gameId);
      return save.execute(resultOf(game, play));
    },
    // The levels of the game on the hex figure, as rows, or the code of a failure.
    async list(): Promise<Row[] | string> {
      const list = listLevelsOver(levels, progress);
      const result = await list.execute({ gameId: game.gameId, figure: TopologyId.hex });
      return result.ok ? result.value.levels.map(rowOf) : result.error.code;
    },
  };
}

// The rows after a won first level: it is completed with `stars`, the second level is open,
// and every later level stays locked (S3-12). The later ids come from the invented levels
// of the hex figure. The levels of the square and of the triangle (#354) are not on its list.
async function rowsAfterWin(game: LevelGame, stars: number): Promise<Row[]> {
  const [first, second] = game.levelIds;
  const levels = await new BundledLevelRepository(LevelFileMother.inventedLevels()).list(
    game.gameId,
  );
  const later = levels
    .filter((level) => level.isPlayedOn(TopologyId.hex))
    .slice(2)
    .map((level) => delivered(level.levelId()));
  return [
    { level: first, status: 'completed', stars },
    { level: second, status: 'open' },
    ...later.map((level) => ({ level, status: 'locked' })),
  ];
}

// What a restarted app reads: the listed rows, the saved progress, and the rows that a won
// first level with the stars of the best play gives.
interface Restarted {
  readonly rows: Row[] | string;
  readonly loaded: GameProgress | undefined;
  readonly afterWin: Row[];
}

// The Testing API of the level results of one game across restarts (issue #495). It runs the real
// `BundledLevelRepository` over the invented level files of `LevelFileMother`, so no bundled level
// is read (#639), and the real local repository over one store in memory. The store keeps only
// texts, so only the saved text crosses a restart.
export class LevelResultsRestartTestingApi extends TestingApi<SavedProgress> {
  private readonly store = new InMemoryKeyValueStore();
  private restarted: Restarted | undefined;

  constructor(private readonly game: LevelGame) {
    super();
  }

  givenARunSaved(play: Play): this {
    return this.arrange(async () => {
      await runOf(this.game, this.store).save(play);
    });
  }

  // One run of the app saves each play of `plays`.
  async whenOneRunSaves(...plays: readonly Play[]): Promise<this> {
    await this.arranged();
    const run = runOf(this.game, this.store);
    for (const play of plays) await this.act(() => run.save(play));
    return this;
  }

  async whenARestartedRunReadsTheLevels(): Promise<this> {
    await this.arranged();
    const run = runOf(this.game, this.store);
    const rows = await run.list();
    const loaded = await run.progress.load(ProgressOwner.anonymous, this.game.gameId);
    this.restarted = {
      rows,
      loaded,
      afterWin: await rowsAfterWin(this.game, this.game.best.stars),
    };
    return this;
  }

  thenTheSaveAnswersAre(...answers: Result<SavedProgress>[]): this {
    expect(this.results()).toEqual(answers);
    return this;
  }

  thenTheListShowsTheFirstLevelWonWithTheBestStars(): this {
    expect(this.read().rows).toEqual(this.read().afterWin);
    return this;
  }

  thenTheSavedProgressKeeps(play: Play): this {
    expect(this.read().loaded?.keeps(recordOf(this.game, play))).toBe(true);
    return this;
  }

  // The saved progress keeps the record of `kept` and of no play of `others`.
  thenTheSavedProgressKeepsOnly(kept: Play, others: readonly Play[]): this {
    const { loaded } = this.read();
    expect([kept, ...others].map((play) => loaded?.keeps(recordOf(this.game, play)))).toEqual([
      true,
      ...others.map(() => false),
    ]);
    return this;
  }

  private read(): Restarted {
    if (this.restarted === undefined) throw new RangeError('No restarted run read the levels.');
    return this.restarted;
  }
}
