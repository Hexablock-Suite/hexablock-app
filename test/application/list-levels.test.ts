/** @jest-environment node */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { BundledLevelRepository } from '../../src/adapters/bundled-level-repository';
import { LocalProgressRepository } from '../../src/adapters/local-progress-repository';
import type { LevelRepository } from '../../src/application/ports/level-repository';
import type { LevelList, LevelSummary } from '../../src/application/levels/level-summary';
import { ListLevels, type ListLevelsRequest } from '../../src/application/levels/list-levels';
import type { ProgressRepository } from '../../src/application/ports/progress-repository';
import { Result } from '../../src/application/result';
import { SaveProgress } from '../../src/application/progress/save-progress';
import { ElapsedTime } from '../../src/domain/shared/elapsed-time';
import { GameId } from '../../src/domain/shared/game-id';
import { GameProgress } from '../../src/domain/progress/game-progress';
import { TopologyId } from '../../src/domain/shared/topology-id';
import { HexGeometry } from '../../src/domain/engine/geometry/hex-geometry';
import { LevelDefinition } from '../../src/domain/progress/level-definition';
import { LevelId } from '../../src/domain/progress/level-id';
import { LevelStatus } from '../../src/domain/progress/level-status';
import { Moves } from '../../src/domain/shared/moves';
import { GameResult, ProgressRecord } from '../../src/domain/progress/progress-model';
import { Score } from '../../src/domain/shared/score';
import { Stars } from '../../src/domain/progress/stars';
import { FitFactory } from '../../src/domain/variants/hexa-fit/fit-factory';
import { FitLevelBuilder } from '../../src/domain/variants/hexa-fit/fit-level-builder';
import { InMemoryKeyValueStore } from '../support/adapters/in-memory-key-value-store';
import { ManualClock } from '../support/engine/manual-clock';
import { delivered } from '../support/engine/value-receiver';
import { fitLevelFile, squareFitLevelFile } from '../support/variants/hexa-fit/fit-level-file';
import { saveIn } from '../support/adapters/saved-progress';
import { ProgressOwner } from '../../src/application/ports/progress-owner';
import { repoRoot } from '../support/run-tool';

// `ListLevels` lists the levels of a game on the chosen figure with their status and stars
// (issue #168, APP-FR-02, S3-12 and S3-08 in #151). The tests run the real
// `BundledLevelRepository` and the real `LocalProgressRepository` over the in-memory
// `KeyValueStore`. A level is won when `SaveProgress` saves its result.

const FIT = GameId.of('hexa-fit');
const SORT = GameId.of('hexa-sort');
const LINES = GameId.of('hexa-lines');
const geometry = new HexGeometry();
const onHex: ListLevelsRequest = { gameId: FIT, figure: TopologyId.hex };

// One summary as plain data. A status gives its name through `equals()`.
type Row = { level: string; status: string; stars?: number };

const names: readonly (readonly [LevelStatus, string])[] = [
  [LevelStatus.completed, 'completed'],
  [LevelStatus.open, 'open'],
  [LevelStatus.locked, 'locked'],
];

function rowOf(summary: LevelSummary): Row {
  const status = names.find(([named]) => named.equals(summary.status))?.[1] ?? 'unknown';
  const row = { level: delivered(summary.levelId), status };
  return summary.stars === undefined ? row : { ...row, stars: delivered(summary.stars) };
}

// The rows of a success, or the code of a failure.
function rowsOf(result: Result<LevelList>): Row[] | string {
  return result.ok ? result.value.levels.map(rowOf) : result.error.code;
}

// Each level of a success with whether it offers its leaderboard (LEA-05), or the code of a failure.
function offersOf(result: Result<LevelList>): [string, boolean][] | string {
  return result.ok
    ? result.value.levels.map((summary) => [delivered(summary.levelId), summary.offersLeaderboard])
    : result.error.code;
}

// The text of each unavailable level of a success (#307), or the code of a failure.
function unavailableOf(result: Result<LevelList>): string[] | string {
  return result.ok
    ? result.value.unavailable.map((levelId) => delivered(levelId))
    : result.error.code;
}

// The result of one play of the bundled Fit level `fit-01`.
const fitPlay = (moves: number, ms: number) =>
  GameResult.of({
    gameId: FIT,
    score: Score.of(0),
    moves: Moves.of(moves),
    levelId: LevelId.of('fit-01'),
    elapsedMs: ElapsedTime.ofMs(ms),
  });

// The ids of the bundled Fit levels of the hexagon after the first two, in the order
// of the repository. The levels of the square and of the triangle (#354) are not on the list
// of the hexagon.
async function laterFitIds(): Promise<string[]> {
  const levels = await new BundledLevelRepository().list(FIT);
  return levels
    .filter((level) => level.isPlayedOn(TopologyId.hex))
    .slice(2)
    .map((level) => delivered(level.levelId()));
}

// `ListLevels` over the bundled levels, and `SaveProgress` of the first Fit level,
// over one local progress. The progress model counts the stars with the thresholds of `fit-01`.
function fitUseCases(levels: LevelRepository = new BundledLevelRepository()) {
  const progress = new LocalProgressRepository(new InMemoryKeyValueStore());
  const level = LevelDefinition.of(fitLevelFile()).buildWith(new FitLevelBuilder(geometry));
  const model = new FitFactory(geometry, level, new ManualClock()).createProgressModel();
  return {
    progress,
    list: new ListLevels(levels, progress),
    save: new SaveProgress(progress, model, FIT),
  };
}

describe('ListLevels', () => {
  // Done when of issue #168: level N+1 opens when level N is won (S3-12).
  // Four moves in 30 s win the three stars of `fit-01`.
  it('should_open_level_2_and_lock_level_3_when_fit_level_1_is_won', async () => {
    const { list, save } = fitUseCases();
    const later = await laterFitIds();

    const saved = await save.execute(fitPlay(4, 30_000));
    const result = await list.execute(onHex);

    expect(saved).toEqual(Result.success(undefined));
    expect(rowsOf(result)).toEqual([
      { level: 'fit-01', status: 'completed', stars: 3 },
      { level: 'fit-02', status: 'open' },
      ...later.map((level) => ({ level, status: 'locked' })),
    ]);
    expect(later[0]).toBe('fit-03');
  });

  // Done when of issue #168: thirteen moves pass every move limit of `fit-01`, so the play
  // wins zero stars (D22). The level is still won, so the next level opens.
  it('should_open_the_next_level_when_a_level_is_won_with_zero_stars', async () => {
    const { list, save } = fitUseCases();
    const later = await laterFitIds();

    await save.execute(fitPlay(13, 1000));
    const result = await list.execute(onHex);

    expect(rowsOf(result)).toEqual([
      { level: 'fit-01', status: 'completed', stars: 0 },
      { level: 'fit-02', status: 'open' },
      ...later.map((level) => ({ level, status: 'locked' })),
    ]);
  });

  // LEA-05 (#576): `ListLevels` decides which level offers its leaderboard (APP-FR-14, #47).
  // Only the completed level offers it. The open level and the locked levels do not.
  it('should_offer_the_leaderboard_only_for_the_completed_levels_when_the_levels_are_listed', async () => {
    const { list, save } = fitUseCases();
    const later = await laterFitIds();

    await save.execute(fitPlay(4, 30_000));
    const result = await list.execute(onHex);

    expect(offersOf(result)).toEqual([
      ['fit-01', true],
      ['fit-02', false],
      ...later.map((level) => [level, false]),
    ]);
  });

  // LEA-05 (#576): a level won with zero stars is completed (D22), so it offers its leaderboard.
  // Thirteen moves pass every move limit of `fit-01`.
  it('should_offer_the_leaderboard_when_a_level_was_completed_with_0_stars', async () => {
    const { list, save } = fitUseCases();

    await save.execute(fitPlay(13, 1000));
    const result = await list.execute(onHex);

    expect(rowsOf(result)).toContainEqual({ level: 'fit-01', status: 'completed', stars: 0 });
    expect(offersOf(result)).toContainEqual(['fit-01', true]);
  });

  // Done when of issue #168: Fit lists only the levels of the chosen figure (S3-08).
  // The square level has order 2. It is the first level of the square figure, so it is open.
  it('should_list_only_the_level_of_the_chosen_figure_when_a_hex_level_and_a_square_level_exist', async () => {
    const { list } = fitUseCases(
      new BundledLevelRepository([fitLevelFile(), squareFitLevelFile()]),
    );

    const hex = await list.execute(onHex);
    const square = await list.execute({ gameId: FIT, figure: TopologyId.square });

    expect(rowsOf(hex)).toEqual([{ level: 'fit-01', status: 'open' }]);
    expect(rowsOf(square)).toEqual([{ level: 'fit-square-01', status: 'open' }]);
  });

  // The open point of S3-08: the list of a figure with no level is empty, and it is no failure.
  // A game with no levels, such as Hexa Lines, gives the same empty list.
  // Since #354 every figure has bundled Fit levels, so the repository holds only a hex level.
  it('should_give_an_empty_list_when_no_level_of_the_game_is_played_on_the_chosen_figure', async () => {
    const { list } = fitUseCases(new BundledLevelRepository([fitLevelFile()]));

    const results = [
      await list.execute({ gameId: FIT, figure: TopologyId.triangle }),
      await list.execute({ gameId: LINES, figure: TopologyId.hex }),
    ];

    expect(results).toEqual([
      Result.success({ levels: [], unavailable: [] }),
      Result.success({ levels: [], unavailable: [] }),
    ]);
  });

  // Done when of issue #354: with the square or the triangle chosen, Fit and Sort list
  // their bundled levels of that figure, in order. The first level is open,
  // and the others are locked.
  it('should_list_the_bundled_fit_and_sort_levels_of_the_figure_when_the_square_or_the_triangle_is_chosen', async () => {
    const { list } = fitUseCases();
    const rows: [string, Row[] | string][] = [];

    for (const [figure, name] of [
      [TopologyId.square, 'square'],
      [TopologyId.triangle, 'triangle'],
    ] as const) {
      for (const [gameId, game] of [
        [FIT, 'fit'],
        [SORT, 'sort'],
      ] as const) {
        rows.push([`${game} on ${name}`, rowsOf(await list.execute({ gameId, figure }))]);
      }
    }

    const levelsOf = (prefix: string): Row[] => [
      { level: `${prefix}-01`, status: 'open' },
      { level: `${prefix}-02`, status: 'locked' },
      { level: `${prefix}-03`, status: 'locked' },
    ];
    expect(rows).toEqual([
      ['fit on square', levelsOf('fit-square')],
      ['sort on square', levelsOf('sort-square')],
      ['fit on triangle', levelsOf('fit-triangle')],
      ['sort on triangle', levelsOf('sort-triangle')],
    ]);
  });

  it('should_open_only_the_first_level_when_the_game_has_no_saved_progress', async () => {
    const { list } = fitUseCases();
    const later = await laterFitIds();

    const result = await list.execute(onHex);

    expect(rowsOf(result)).toEqual([
      { level: 'fit-01', status: 'open' },
      { level: 'fit-02', status: 'locked' },
      ...later.map((level) => ({ level, status: 'locked' })),
    ]);
  });

  // The `order` of each file places the level, not the order of the repository.
  // Level 2 is won and level 1 is not: level 1 stays open, and level 3 opens after level 2.
  it('should_list_the_levels_in_their_order_when_the_repository_gives_them_in_another_order', async () => {
    const level = (id: string, order: number) => ({ ...fitLevelFile(), levelId: id, order });
    const { list, progress } = fitUseCases(
      new BundledLevelRepository([level('fit-03', 3), level('fit-01', 1), level('fit-02', 2)]),
    );
    const saved = GameProgress.start(FIT);
    saved.recordLevel(
      ProgressRecord.of({
        gameId: FIT,
        score: Score.of(0),
        levelId: LevelId.of('fit-02'),
        stars: Stars.of(1),
      }),
    );
    await saveIn(progress, saved);

    const result = await list.execute(onHex);

    expect(rowsOf(result)).toEqual([
      { level: 'fit-01', status: 'open' },
      { level: 'fit-02', status: 'completed', stars: 1 },
      { level: 'fit-03', status: 'open' },
    ]);
  });

  // Issue #307: the list gives each level of the game that the repository names as unavailable,
  // apart from the levels. Such a level has no figure and no order, so it stays out of the chain
  // of open levels, and every figure of the game names it. Another game names none of them.
  it('should_give_the_unavailable_levels_of_the_game_apart_from_the_levels_when_the_repository_names_them', async () => {
    const bundled = new BundledLevelRepository([fitLevelFile()]);
    const { list } = fitUseCases({
      list: (gameId) => bundled.list(gameId),
      levelOf: (gameId, levelId) => bundled.levelOf(gameId, levelId),
      unavailable: async (gameId) => (gameId.equals(FIT) ? [LevelId.of('fit-16')] : []),
    });

    const hex = await list.execute(onHex);
    const triangle = await list.execute({ gameId: FIT, figure: TopologyId.triangle });
    const lines = await list.execute({ gameId: LINES, figure: TopologyId.hex });

    expect([rowsOf(hex), unavailableOf(hex)]).toEqual([
      [{ level: 'fit-01', status: 'open' }],
      ['fit-16'],
    ]);
    expect([rowsOf(triangle), unavailableOf(triangle)]).toEqual([[], ['fit-16']]);
    expect([rowsOf(lines), unavailableOf(lines)]).toEqual([[], []]);
  });

  // No exception leaves `execute()` (classes.md decision 28).
  it('should_fail_with_list_failed_when_a_port_throws', async () => {
    const error = new Error('The store is gone.');
    const brokenLevels: LevelRepository = {
      list: () => Promise.reject(error),
      levelOf: () => Promise.reject(error),
      unavailable: () => Promise.reject(error),
    };
    const brokenProgress: ProgressRepository = {
      load: () => Promise.reject(error),
      owner: () => Promise.resolve(ProgressOwner.anonymous),
      update: () => Promise.resolve(),
    };
    const { progress } = fitUseCases();

    const results = [
      await new ListLevels(brokenLevels, progress).execute(onHex),
      await new ListLevels(new BundledLevelRepository(), brokenProgress).execute(onHex),
    ];

    expect(
      results.map((result) =>
        result.ok ? 'success' : [result.error.code, result.error.message, result.error.cause],
      ),
    ).toEqual([
      ['list-failed', 'The store is gone.', error],
      ['list-failed', 'The store is gone.', error],
    ]);
  });

  // Issue #581: `BundledLevelRepository` imports each level file by hand. Every file of the level
  // folders is a level that `ListLevels` lists for its game on its figure.
  it('should_list_every_level_file_of_the_folders_when_each_game_is_listed_on_each_figure', async () => {
    const listLevels = new ListLevels(
      new BundledLevelRepository(),
      new LocalProgressRepository(new InMemoryKeyValueStore()),
    );
    const figures = [
      ['hex', TopologyId.hex],
      ['square', TopologyId.square],
      ['triangle', TopologyId.triangle],
    ] as const;
    const inFolders = ['fit', 'sort'].flatMap((folder) => {
      const dir = path.join(repoRoot, 'src/adapters/levels', folder);
      return readdirSync(dir)
        .filter((name) => name.endsWith('.json'))
        .map((name) => {
          const level = JSON.parse(readFileSync(path.join(dir, name), 'utf8')) as {
            gameId: string;
            topology: string;
            levelId: string;
          };
          return `${level.gameId} ${level.topology} ${level.levelId}`;
        });
    });

    const listed: string[] = [];
    for (const [game, gameId] of [
      ['hexa-fit', FIT],
      ['hexa-sort', SORT],
    ] as const) {
      for (const [topology, figure] of figures) {
        const rows = rowsOf(await listLevels.execute({ gameId, figure }));
        if (typeof rows === 'string') throw new Error(rows);
        listed.push(...rows.map(({ level }) => `${game} ${topology} ${level}`));
      }
    }

    expect(listed.sort()).toEqual(inFolders.sort());
  });
});
