import { BundledLevelRepository } from '../../../../src/adapters/bundled-level-repository';
import type { MoveResult } from '../../../../src/application/game/move-result';
import type { LevelRepository } from '../../../../src/application/ports/level-repository';
import type { BoardState } from '../../../../src/domain/engine/board/board-state';
import type { Cloneable } from '../../../../src/domain/engine/cloneable';
import type { IVariantFactory } from '../../../../src/domain/engine/factory/variant-factory';
import { HexGeometry } from '../../../../src/domain/engine/geometry/hex-geometry';
import { valueOf } from '../../application/game-use-cases';
import { GameLevelRepositoryDouble } from '../../doubles/game-level-repository-double';
import { GameProgressDouble } from '../../doubles/game-progress-double';
import { ManualClock } from '../../engine/manual-clock';
import { startVariant } from '../../engine/variant-game';
import { GameIdMother } from '../../mothers/game-id-mother';
import { LevelFileMother, type LevelFile } from '../../mothers/level-file-mother';
import { LevelMother } from '../../mothers/level-mother';
import { linesFactory } from '../../variants/hexa-lines/lines-game';
import { mergeFactory } from '../../variants/hexa-merge/merge-game';
import { viewData } from '../../variants/view-data';
import { TestingApi } from '../testing-api';
import { levelGameOver, type LevelGameParts } from '../wiring/game-wiring';
import { fitFactoryOf, sortFactoryOf } from './level-factories';
import { fitLevels, sortLevels } from './level-variants';

type Started = MoveResult<unknown, unknown, unknown>;

// One `StartGame` over one game repository, as the composition root builds it for one game
// on the hexagon, with the types of the variant closed inside.
function levelHandle<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
>(parts: LevelGameParts<TCell, TCoord, TMove, TState>) {
  const { games, startGame } = levelGameOver(parts);
  return {
    start: (levelId?: string) =>
      startGame.execute(levelId === undefined ? {} : { levelId: LevelMother.id(levelId) }),
    current: (): unknown => games.current(),
    freeSpaces: (): unknown[] => games.running().snapshot().boardCopy().freeSpaces(),
  };
}

// The cells, the free spaces and the view data of a new game of `factory`.
function startOf<
  TCell,
  TCoord,
  TMove,
  TState extends BoardState<TCell, TCoord> & Cloneable<TState>,
  TPiece,
>(factory: IVariantFactory<TCell, TCoord, TMove, TState, TPiece>) {
  const photo = startVariant(factory).engine.snapshot();
  return {
    cells: photo.boardCopy().occupiedCells(),
    freeSpaces: photo.boardCopy().freeSpaces(),
    payload: viewData(photo.view()),
  };
}

// The same three parts of the answer of `StartGame`.
function partsOf(result: Started) {
  return { cells: result.cells, freeSpaces: result.freeSpaces, payload: viewData(result.payload) };
}

// The Testing API of `StartGame` with the real `LevelGameFactories` of layer 3 over the real
// `BundledLevelRepository` (issues #172, #397 and #495). One instance holds one game.
// Each expected start comes from a factory that the Testing API builds from the level file alone.
export class LevelStartTestingApi extends TestingApi<Started> {
  private readonly clock = new ManualClock();
  private levels: LevelRepository = new BundledLevelRepository();
  private progress = GameProgressDouble.withWon(GameIdMother.fit());
  private build: (() => ReturnType<typeof levelHandle>) | undefined;
  private built: ReturnType<typeof levelHandle> | undefined;
  private runningBefore: unknown;

  // The registered factory of each game with levels is a level that the tests do not start.
  // The first two Fit levels are won, so `fit-02` and `fit-03` are open.
  givenAFitGame(): this {
    return this.givenAFitGameWithWonLevels('fit-01', 'fit-02');
  }

  givenAFitGameWithWonLevels(...won: string[]): this {
    this.progress = GameProgressDouble.withWon(GameIdMother.fit(), ...won);
    return this.fitGame();
  }

  // The progress keeps a won result of each level of `results` with its stars.
  givenAFitGameWithLevelsWonWithStars(
    ...results: (readonly [levelId: string, stars: number])[]
  ): this {
    this.progress = GameProgressDouble.withStars(GameIdMother.fit(), ...results);
    return this.fitGame();
  }

  givenAFitGameWithNoSavedProgress(): this {
    return this.givenAFitGameWithWonLevels();
  }

  givenAFitGameWhoseProgressCannotBeRead(): this {
    this.progress = GameProgressDouble.unreadable('The progress cannot be read.');
    return this.fitGame();
  }

  // The repository gives these levels, in this order, in place of the bundled files.
  givenTheRepositoryGivesTheLevels(...files: LevelFile[]): this {
    this.levels = new GameLevelRepositoryDouble(files);
    return this;
  }

  givenASortGame(): this {
    const variant = sortLevels(new HexGeometry(), new ManualClock());
    this.progress = GameProgressDouble.withWon(GameIdMother.sort());
    this.build = () =>
      levelHandle({
        gameId: GameIdMother.sort(),
        registered: sortFactoryOf(LevelFileMother.sort02()),
        levels: this.levels,
        levelVariant: variant,
        progress: this.progress,
      });
    return this;
  }

  givenALinesGame(): this {
    this.progress = GameProgressDouble.withWon(GameIdMother.lines());
    this.build = () =>
      levelHandle({
        gameId: GameIdMother.lines(),
        registered: linesFactory(),
        levels: this.levels,
        progress: this.progress,
      });
    return this;
  }

  givenAMergeGame(): this {
    this.progress = GameProgressDouble.withWon(GameIdMother.merge());
    this.build = () =>
      levelHandle({
        gameId: GameIdMother.merge(),
        registered: mergeFactory(),
        levels: this.levels,
        progress: this.progress,
      });
    return this;
  }

  whenTheLevelStarts(levelId: string): Promise<this> {
    return this.start(levelId);
  }

  async whenTheLevelsStart(...levelIds: string[]): Promise<this> {
    for (const levelId of levelIds) await this.start(levelId);
    return this;
  }

  whenAGameStartsWithNoLevel(): Promise<this> {
    return this.start();
  }

  thenTheStartsAnswer(...codes: string[]): this {
    expect(this.codes()).toEqual(codes);
    return this;
  }

  thenTheStartsAreThoseOfTheFitLevels(...files: LevelFile[]): this {
    expect(this.startedParts()).toEqual(files.map((file) => startOf(fitFactoryOf(file))));
    return this;
  }

  thenTheStartIsThatOfTheSortLevel(file: LevelFile): this {
    expect(partsOf(this.value())).toEqual(startOf(sortFactoryOf(file)));
    return this;
  }

  thenTheStartIsANewLinesGame(): this {
    expect(this.startedParts()).toEqual([startOf(linesFactory())]);
    return this;
  }

  thenTheStartIsANewMergeGame(): this {
    expect(this.startedParts()).toEqual([startOf(mergeFactory())]);
    return this;
  }

  thenTheStartOffersFreeSpaces(count: number): this {
    expect(this.value().freeSpaces.length).toEqual(count);
    return this;
  }

  thenTheRunningGameHasTheFreeSpacesOfTheLastStart(): this {
    expect(this.game().freeSpaces()).toEqual(this.value().freeSpaces);
    return this;
  }

  // The game that ran before the last start still runs.
  thenTheRunningGameIsKept(): this {
    expect(this.runningBefore).toBeDefined();
    expect(this.game().current() === this.runningBefore).toBe(true);
    return this;
  }

  thenAGameRuns(): this {
    expect(this.game().current()).toBeDefined();
    return this;
  }

  thenNoGameRuns(): this {
    expect(this.game().current()).toBeUndefined();
    return this;
  }

  thenNoProgressWasRead(): this {
    expect(this.progress.load).not.toHaveBeenCalled();
    return this;
  }

  private fitGame(): this {
    const variant = fitLevels(new HexGeometry(), this.clock);
    this.build = () =>
      levelHandle({
        gameId: GameIdMother.fit(),
        registered: fitFactoryOf(LevelFileMother.fit01(), this.clock),
        levels: this.levels,
        levelVariant: variant,
        progress: this.progress,
      });
    return this;
  }

  // Builds the game one time, after every `given...` call.
  private game() {
    this.built ??= this.build!();
    return this.built;
  }

  private start(levelId?: string): Promise<this> {
    return this.act(() => {
      this.runningBefore = this.game().current();
      return this.game().start(levelId);
    });
  }

  private codes(): string[] {
    return this.results().map((result) => (result.ok ? 'started' : result.error.code));
  }

  private startedParts() {
    return this.results().map((result) => partsOf(valueOf(result)));
  }
}
