import { LocalProgressRepository } from '../../../../src/adapters/local-progress-repository';
import { ProgressOwner } from '../../../../src/application/ports/progress-owner';
import type { ProgressRepository } from '../../../../src/application/ports/progress-repository';
import { HexGeometry } from '../../../../src/domain/engine/geometry/hex-geometry';
import { GameResult } from '../../../../src/domain/progress/progress-model';
import { ElapsedTime } from '../../../../src/domain/shared/elapsed-time';
import { Moves } from '../../../../src/domain/shared/moves';
import { Score } from '../../../../src/domain/shared/score';
import { InMemoryKeyValueStore } from '../../adapters/in-memory-key-value-store';
import { ArrivingLevelRepositoryDouble } from '../../doubles/arriving-level-repository-double';
import { GameProgressDouble } from '../../doubles/game-progress-double';
import { ManualClock } from '../../engine/manual-clock';
import { delivered } from '../../engine/value-receiver';
import { GameIdMother } from '../../mothers/game-id-mother';
import { LevelFileMother, type LevelFile } from '../../mothers/level-file-mother';
import { LevelMother } from '../../mothers/level-mother';
import { TestingApi } from '../testing-api';
import { levelGameOver } from '../wiring/game-wiring';
import { saveProgressOfRunningGame } from '../wiring/progress-wiring';
import { fitFactoryOf } from './level-factories';
import type { WonPlay } from '../saved-progress/save-progress-stars-testing-api';
import { levelDefinitionOf } from '../../../../src/adapters/level-file-section';
import { fitLevels } from './level-variants';

// The Testing API of the played copy of a level (#523). One game of Hexa Fit on the hexagon runs
// `StartGame` and `SaveProgress` over one game repository, as the composition root builds them.
// The levels are the invented `fit-01` and `fit-02` of `LevelFileMother` (#639), and a newer copy
// of a level can arrive at any time.
// The progress is the real local repository over a store in memory, and `fit-01` is won with
// no star kept, so both levels start.
export class PlayedCopyTestingApi extends TestingApi<unknown> {
  private readonly levels = new ArrivingLevelRepositoryDouble([
    LevelFileMother.fit(),
    LevelFileMother.secondFit(),
  ]);
  private readonly saved = new LocalProgressRepository(new InMemoryKeyValueStore());
  private readonly game = levelGameOver({
    gameId: GameIdMother.fit(),
    registered: fitFactoryOf(LevelFileMother.fit()),
    levels: this.levels,
    levelVariant: fitLevels(new HexGeometry(), new ManualClock()),
    progress: GameProgressDouble.withWon(GameIdMother.fit(), 'fit-01'),
  });
  private freeSpaces: number | undefined;
  private readsBeforeTheSave: number | undefined;
  private stars: number | undefined;

  givenANewerCopyArrives(file: LevelFile): this {
    return this.arrange(() => this.levels.arrive(file));
  }

  givenANewerCopyArrivesAfterTheNextRead(file: LevelFile): this {
    return this.arrange(() => this.levels.arriveAfterTheNextRead(file));
  }

  givenTheLevelIsStarted(levelId: string): this {
    return this.arrange(async () => {
      await this.whenTheLevelStarts(levelId);
      this.value();
    });
  }

  whenTheLevelStarts(levelId: string): Promise<this> {
    return this.act(async () => {
      const started = await this.game.startGame.execute({ levelId: LevelMother.id(levelId) });
      this.freeSpaces = started.ok ? started.value.freeSpaces.length : undefined;
      return started;
    });
  }

  whenTheWonPlayIsSaved(play: WonPlay): Promise<this> {
    return this.act(() => this.save(play, this.saved));
  }

  // The player starts the level again while the save waits for the owner of the progress.
  whenTheWonPlayIsSavedWhileTheLevelStartsAgain(play: WonPlay): Promise<this> {
    return this.act(async () => {
      let release = (): void => {};
      const held = new Promise<void>((resolve) => (release = resolve));
      const saving = this.save(play, {
        owner: async () => {
          await held;
          return this.saved.owner();
        },
        load: (owner, gameId) => this.saved.load(owner, gameId),
        update: (owner, gameId, change) => this.saved.update(owner, gameId, change),
      });
      await this.game.startGame.execute({ levelId: LevelMother.id(play.levelId) });
      release();
      return saving;
    });
  }

  thenTheStoredStarsAre(stars: number | undefined): this {
    expect(this.stars).toBe(stars);
    return this;
  }

  thenTheStartedLevelHasFreeSpaces(count: number): this {
    expect(this.freeSpaces).toBe(count);
    return this;
  }

  thenTheLevelsWereRead(times: number): this {
    expect(this.levels.reads()).toBe(times);
    return this;
  }

  thenTheSaveReadNoLevel(): this {
    expect(this.levels.reads()).toBe(this.readsBeforeTheSave);
    return this;
  }

  // The definition that the game repository keeps with the running game of the level of `file`.
  thenTheRunningGameKeepsTheDefinitionOf(file: LevelFile): this {
    const kept = this.game.games.playedCopyOf(levelDefinitionOf(file).levelId())?.level;
    expect(kept?.equals(levelDefinitionOf(file))).toBe(true);
    return this;
  }

  thenTheRunningGameKeepsADefinitionThatDiffersFrom(file: LevelFile): this {
    const kept = this.game.games.playedCopyOf(levelDefinitionOf(file).levelId())?.level;
    expect(kept?.equals(levelDefinitionOf(file))).toBe(false);
    return this;
  }

  // Saves the won play `play` over `repository` and keeps the stars that the progress then holds.
  private async save(play: WonPlay, repository: ProgressRepository) {
    this.readsBeforeTheSave = this.levels.reads();
    const levelId = LevelMother.id(play.levelId);
    const save = saveProgressOfRunningGame(repository, this.game.games, GameIdMother.fit());
    const answer = await save.execute(
      GameResult.of({
        gameId: GameIdMother.fit(),
        score: Score.of(0),
        moves: Moves.of(play.moves),
        levelId,
        ...(play.elapsedMs === undefined ? {} : { elapsedMs: ElapsedTime.ofMs(play.elapsedMs) }),
      }),
    );
    const progress = await this.saved.load(ProgressOwner.anonymous, GameIdMother.fit());
    const stars = progress?.starsOf(levelId);
    this.stars = stars === undefined ? undefined : delivered(stars);
    return answer;
  }
}
