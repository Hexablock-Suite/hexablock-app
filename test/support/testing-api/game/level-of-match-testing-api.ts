import type { MoveResult } from '../../../../src/application/game/move-result';
import type { Result } from '../../../../src/application/result';
import { HexGeometry } from '../../../../src/domain/engine/geometry/hex-geometry';
import { Moves } from '../../../../src/domain/shared/moves';
import { valueOf } from '../../application/game-use-cases';
import { GameLevelRepositoryDouble } from '../../doubles/game-level-repository-double';
import { ManualClock } from '../../engine/manual-clock';
import { GameIdMother } from '../../mothers/game-id-mother';
import { GameMoveMother } from '../../mothers/game-move-mother';
import { LevelFileMother } from '../../mothers/level-file-mother';
import { LevelMother } from '../../mothers/level-mother';
import { linesFactory } from '../../variants/hexa-lines/lines-game';
import { TestingApi } from '../testing-api';
import { levelGameOver } from '../wiring/game-wiring';
import { gameHandle } from './game-handle';
import { fitFactoryOf } from './level-factories';
import { fitLevels } from './level-variants';

type Answered = MoveResult<unknown, unknown, unknown>;

interface Game {
  start(levelId?: string): Promise<Result<Answered>>;
  playTheFirstWitnessMove(): Promise<Result<Answered>>;
  undo(): Promise<Result<Answered>>;
}

// The Testing API of the level of a match in `MoveResult` (issues #180 and #495).
export class LevelOfMatchTestingApi extends TestingApi<Answered> {
  private game: Game | undefined;

  // The game use cases of Hexa Fit on the hexagon over a level repository double that holds the
  // invented level `fit-01` of `LevelFileMother.fit()` (#639). With no level id, the game starts
  // with the factory of that level, as the registered game of a figure does.
  givenAFitGameOverAnInventedLevel(): this {
    const clock = new ManualClock();
    const { startGame, applyMove, undoMove } = levelGameOver({
      gameId: GameIdMother.fit(),
      registered: fitFactoryOf(LevelFileMother.fit(), clock),
      levels: new GameLevelRepositoryDouble([LevelFileMother.fit()]),
      levelVariant: fitLevels(new HexGeometry(), clock),
    });
    this.game = {
      start: (levelId) =>
        startGame.execute(levelId === undefined ? {} : { levelId: LevelMother.id(levelId) }),
      playTheFirstWitnessMove: () => applyMove.execute({ move: GameMoveMother.firstOfFit01() }),
      undo: () => undoMove.execute({}),
    };
    return this;
  }

  givenALinesGame(): this {
    const lines = gameHandle(linesFactory());
    this.game = {
      start: () => lines.start(),
      playTheFirstWitnessMove: () => lines.play(lines.firstMove()),
      undo: () => lines.undo(),
    };
    return this;
  }

  givenTheLevelStarted(levelId: string): this {
    return this.arrange(async () => void valueOf(await this.game!.start(levelId)));
  }

  givenTheLevelStartedWithItsFirstMove(levelId: string): this {
    return this.givenTheLevelStarted(levelId).arrange(
      async () => void valueOf(await this.game!.playTheFirstWitnessMove()),
    );
  }

  whenTheLevelStarts(levelId: string): Promise<this> {
    return this.act(() => this.game!.start(levelId));
  }

  whenAGameStartsWithNoLevel(): Promise<this> {
    return this.act(() => this.game!.start());
  }

  whenTheFirstWitnessMoveIsPlayed(): Promise<this> {
    return this.act(() => this.game!.playTheFirstWitnessMove());
  }

  whenTheMoveIsUndone(): Promise<this> {
    return this.act(() => this.game!.undo());
  }

  thenTheAnswerCarriesTheLevel(levelId: string): this {
    expect(this.value().levelId?.equals(LevelMother.id(levelId))).toBe(true);
    return this;
  }

  thenTheAnswerCountsMoves(count: number): this {
    expect(this.value().moves?.equals(Moves.of(count))).toBe(true);
    return this;
  }

  thenTheAnswerHasNoLevelMember(): this {
    expect('levelId' in this.value()).toBe(false);
    return this;
  }

  thenTheAnswerHasNeitherALevelNorAMoveCount(): this {
    const started = this.value();
    expect(['levelId' in started, 'moves' in started]).toEqual([false, false]);
    return this;
  }
}
