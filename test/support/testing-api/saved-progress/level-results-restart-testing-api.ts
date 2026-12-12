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
import { valueOf } from '../../application/game-use-cases';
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
// or equal moves and more time.
export interface LevelGame {
  readonly gameId: GameId;
  // The first invented level of the game.
  readonly levelId: string;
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
    levelId: LevelId.of(game.levelId),
    elapsedMs: play.ms === undefined ? undefined : ElapsedTime.ofMs(play.ms),
  });
}

// The record that the progress of `game` keeps for `play` on its first level.
function recordOf(game: LevelGame, play: Play): ProgressRecord {
  return ProgressRecord.of({
    gameId: game.gameId,
    score: Score.of(0),
    levelId: LevelId.of(game.levelId),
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
      const first = LevelId.of(game.levelId);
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

// The Testing API of the level results of one game across restarts (issue #495). It runs the real
// `BundledLevelRepository` over the invented level files of `LevelFileMother`, so no bundled level
// is read (#639), and the real local repository over one store in memory. The store keeps only
// texts, so only the saved text crosses a restart.
export class LevelResultsRestartTestingApi extends TestingApi<SavedProgress> {
  private readonly store = new InMemoryKeyValueStore();
  private rows: Row[] | string | undefined;
  private loaded: GameProgress | undefined;

  constructor(private readonly game: LevelGame) {
    super();
  }

  givenARunSaved(play: Play): this {
    return this.arrange(async () => void valueOf(await this.newRun().save(play)));
  }

  whenANewRunSaves(play: Play): Promise<this> {
    return this.act(() => this.newRun().save(play));
  }

  async whenARestartedRunReadsTheLevels(): Promise<this> {
    await this.arranged();
    this.rows = await this.newRun().list();
    return this;
  }

  thenTheListedLevelsAre(...rows: Row[]): this {
    expect(this.rows).toEqual(rows);
    return this;
  }

  // The saved progress keeps the record of `kept` and of no play of `others`.
  thenTheSavedProgressKeepsOnly(kept: Play, ...others: Play[]): this {
    expect([kept, ...others].map((play) => this.loaded?.keeps(recordOf(this.game, play)))).toEqual([
      true,
      ...others.map(() => false),
    ]);
    return this;
  }

  // A restarted run reads the progress that the last save left in the store.
  protected override async observe(): Promise<void> {
    this.loaded = await this.newRun().progress.load(ProgressOwner.anonymous, this.game.gameId);
  }

  private newRun() {
    return runOf(this.game, this.store);
  }
}
