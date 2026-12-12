import type { MoveResult } from '../../../../src/application/game/move-result';
import type { Result } from '../../../../src/application/result';
import { HexGeometry } from '../../../../src/domain/engine/geometry/hex-geometry';
import type { FitView } from '../../../../src/domain/variants/hexa-fit/fit-state';
import type { ColorStack } from '../../../../src/domain/variants/hexa-sort/color-stack';
import type { SortView } from '../../../../src/domain/variants/hexa-sort/sort-state';
import { GameLevelRepositoryDouble } from '../../doubles/game-level-repository-double';
import { ManualClock } from '../../engine/manual-clock';
import { delivered } from '../../engine/value-receiver';
import { GameIdMother } from '../../mothers/game-id-mother';
import { LevelFileMother, type FitFigure, type LevelFile } from '../../mothers/level-file-mother';
import { LevelMother } from '../../mothers/level-mother';
import { names } from '../../variants/hexa-sort/sort-game';
import { fitViewData, sortViewData } from '../../variants/view-data';
import { StepRandom } from '../../engine/step-random';
import { valueOf } from '../../application/game-use-cases';
import { TestingApi } from '../testing-api';
import { levelGameOver } from '../wiring/game-wiring';
import { levelDefinitionOf } from '../../../../src/adapters/level-file-section';
import { fitLevels, sortLevels } from './level-variants';

type Started = MoveResult<unknown, unknown, unknown>;

// The count of color runs of `stack`: a run is the top run of what stays when the runs above it
// leave (D21).
function runsOf(stack: ColorStack): number {
  let runs = 0;
  for (let rest = stack; !rest.isEmpty(); rest = rest.withoutTopRun()) runs += 1;
  return runs;
}

// The stacks of the first tray of a start. An empty slot gives no stack.
function stacksOf(started: Started): ColorStack[] {
  return sortViewData(started.payload as SortView).tray.flatMap((stack) =>
    stack === undefined ? [] : [stack],
  );
}

// The Testing API of `StartGame` over a level repository double that holds one level file
// (issues #496, #579 and #495). It runs the real `LevelGameFactories` and the real level builder
// of the variant of the file.
export class LevelFileStartTestingApi extends TestingApi<Started> {
  private levelId = '';
  private start: (() => Promise<Result<Started>>) | undefined;
  private current: (() => unknown) | undefined;

  // A `StartGame` of Hexa Fit on `figure` over a repository that holds the one level `file`.
  givenAFitLevelFile(file: LevelFile, figure: FitFigure = LevelFileMother.hexFigure()): this {
    const variant = fitLevels(figure.geometry, new ManualClock());
    const { games, startGame } = levelGameOver({
      gameId: GameIdMother.fit(),
      registered: variant.factoryOf(levelDefinitionOf(figure.registered)),
      levels: new GameLevelRepositoryDouble([file]),
      levelVariant: variant,
      topology: figure.topology,
    });
    this.levelId = file.levelId;
    this.start = () => startGame.execute({ levelId: LevelMother.id(this.levelId) });
    this.current = () => games.current();
    return this;
  }

  // A `StartGame` of Hexa Sort on the hexagon over a repository that holds the one level `file`.
  // Each match starts from the same draw, the seed 1.
  givenASortLevelFile(file: LevelFile): this {
    return this.givenASortLevelFileWithDraws(file);
  }

  // The same `StartGame`, but the random source double gives each new match another draw:
  // the first match picks the seed 0, and the next one the seed 1 (issue #570).
  givenASortLevelFileWithANewDrawForEachMatch(file: LevelFile): this {
    return this.givenASortLevelFileWithDraws(file, new StepRandom([0, 1 / 2 ** 32]));
  }

  private givenASortLevelFileWithDraws(file: LevelFile, random?: StepRandom): this {
    const variant = sortLevels(new HexGeometry(), new ManualClock());
    const { games, startGame } = levelGameOver({
      gameId: GameIdMother.sort(),
      registered: variant.factoryOf(levelDefinitionOf(LevelFileMother.invented('sort-01'))),
      levels: new GameLevelRepositoryDouble([file]),
      levelVariant: variant,
      random,
    });
    this.levelId = file.levelId;
    this.start = () => startGame.execute({ levelId: LevelMother.id(this.levelId) });
    this.current = () => games.current();
    return this;
  }

  whenTheLevelOfTheFileStarts(): Promise<this> {
    return this.act(() => this.start!());
  }

  // The filled and the free cells, the tray, the placed pieces and the move count of a started
  // Fit level.
  thenTheFitGameStartsAs(expected: {
    filled: number;
    free: number;
    tray: string[];
    placed: unknown[];
    moves: number;
  }): this {
    const started = this.value();
    const { remaining, placed, moves } = fitViewData(started.payload as FitView<unknown>);
    expect({
      filled: started.cells.length,
      free: started.freeSpaces.length,
      tray: remaining.map((piece) => delivered(piece.occupant())),
      placed,
      moves: delivered(moves),
    }).toEqual(expected);
    return this;
  }

  // The one `StartGame` starts the level of the file two times.
  async whenTheLevelOfTheFileStartsTwice(): Promise<this> {
    await this.act(() => this.start!());
    return this.act(() => this.start!());
  }

  // For each seed of `seeds`, a new `StartGame` starts a seeded level of `colors` with that seed.
  async whenTheSeededLevelStartsWithEachSeed(
    colors: readonly string[],
    seeds: readonly number[],
  ): Promise<this> {
    for (const seed of seeds) {
      this.givenASortLevelFile(LevelFileMother.sortWith('source', { seed, colors }));
      await this.act(() => this.start!());
    }
    return this;
  }

  // The code and the text of the failed start, and whether a game runs after it.
  thenTheStartFailsWithTheText(message: string): this {
    const error = this.error();
    expect({
      code: error.code,
      message: error.message,
      running: this.current!() !== undefined,
    }).toEqual({ code: 'start-failed', message, running: false });
    return this;
  }

  // The most color runs of a stack of the first trays of every start: no stack has more,
  // and one stack has that many.
  thenTheMostRunsOfAnOfferedStackAre(most: number): this {
    const runs = this.results().flatMap((result) => stacksOf(valueOf(result)).map(runsOf));
    expect(Math.max(...runs)).toBe(most);
    return this;
  }

  // The colors of each slot of the first tray, from the bottom tile up. An empty slot gives
  // `undefined`.
  thenTheTrayShows(...slots: (string[] | undefined)[]): this {
    const { tray } = sortViewData(this.value().payload as SortView);
    expect(tray.map((stack) => (stack === undefined ? undefined : names(stack)))).toEqual(slots);
    return this;
  }

  // The first trays of the last two starts hold the same stacks in the same slots.
  thenTheTwoTraysAreEqual(): this {
    const [first, second] = this.results()
      .slice(-2)
      .map((result) => stacksOf(valueOf(result)).map((stack) => names(stack)));
    expect(first).toHaveLength(3);
    expect(second).toEqual(first);
    return this;
  }

  thenTheTrayDiffersFromTheTrayOf(other: LevelFileStartTestingApi): this {
    expect(this.trayColors()).not.toEqual(other.trayColors());
    return this;
  }

  thenTheTrayHoldsEveryColor(colors: readonly string[]): this {
    expect(new Set(this.trayColors().flat())).toEqual(new Set(colors));
    return this;
  }

  private stacks(): ColorStack[] {
    return stacksOf(this.value());
  }

  // The colors of each stack of the first tray, from the bottom tile up.
  private trayColors(): string[][] {
    return this.stacks().map((stack) => names(stack));
  }
}
