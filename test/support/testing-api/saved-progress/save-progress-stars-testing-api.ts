import { BundledLevelRepository } from '../../../../src/adapters/bundled-level-repository';
import { LocalProgressRepository } from '../../../../src/adapters/local-progress-repository';
import { LevelId } from '../../../../src/domain/progress/level-id';
import { GameResult, type IProgressModel } from '../../../../src/domain/progress/progress-model';
import { ElapsedTime } from '../../../../src/domain/shared/elapsed-time';
import type { GameId } from '../../../../src/domain/shared/game-id';
import { Moves } from '../../../../src/domain/shared/moves';
import { Score } from '../../../../src/domain/shared/score';
import { TopologyId } from '../../../../src/domain/shared/topology-id';
import { InMemoryKeyValueStore } from '../../adapters/in-memory-key-value-store';
import { valueOf } from '../../application/game-use-cases';
import { delivered } from '../../engine/value-receiver';
import { GameIdMother } from '../../mothers/game-id-mother';
import { TestingApi } from '../testing-api';
import { listLevelsOver, saveProgressOver } from '../wiring/progress-wiring';
import { fitModelOfFile, sortModelOfFile, type LevelFile } from './level-models';
import type { SavedProgress } from '../../../../src/application/progress/save-progress';

// A level file with its game, as the bundled repository reads it.
type GameLevelFile = LevelFile & { readonly gameId: string };

// One won play of a level: its moves, and its time for a timed level.
export interface WonPlay {
  readonly levelId: string;
  readonly moves: number;
  readonly elapsedMs?: number;
}

// The Testing API of `SaveProgress` of one won level (issue #495). It saves over the real local
// repository on a store in memory, and `ListLevels` reads the stored stars back over the real
// `BundledLevelRepository` that holds only the given level file, so no bundled level is read
// (#639).
export class SaveProgressStarsTestingApi extends TestingApi<SavedProgress> {
  private readonly repository = new LocalProgressRepository(new InMemoryKeyValueStore());
  private level: { gameId: GameId; model: IProgressModel; file: GameLevelFile } | undefined;
  private play: WonPlay | undefined;
  private stars: number | undefined | 'not read' = 'not read';

  givenTheFitLevel(file: GameLevelFile): this {
    this.level = { gameId: GameIdMother.fit(), model: fitModelOfFile(file), file };
    return this;
  }

  givenTheSortLevel(file: GameLevelFile): this {
    this.level = { gameId: GameIdMother.sort(), model: sortModelOfFile(file), file };
    return this;
  }

  // The save must succeed.
  async whenTheWonPlayIsSaved(play: WonPlay): Promise<this> {
    const { gameId, model } = this.givenLevel();
    this.play = play;
    const result = GameResult.of({
      gameId,
      score: Score.of(0),
      moves: Moves.of(play.moves),
      levelId: LevelId.of(play.levelId),
      ...(play.elapsedMs === undefined ? {} : { elapsedMs: ElapsedTime.ofMs(play.elapsedMs) }),
    });
    await this.act(() => saveProgressOver(this.repository, model, gameId).execute(result));
    return this;
  }

  // The stars that the stored progress keeps for the level of the play.
  protected override async observe(): Promise<void> {
    this.value();
    const levelId = LevelId.of(this.play!.levelId);
    const listed = valueOf(
      await listLevelsOver(
        new BundledLevelRepository([this.givenLevel().file]),
        this.repository,
      ).execute({
        gameId: this.givenLevel().gameId,
        figure: TopologyId.hex,
      }),
    );
    const stars = listed.levels.find((summary) => summary.levelId.equals(levelId))?.stars;
    this.stars = stars === undefined ? undefined : delivered(stars);
  }

  thenTheStoredStarsAre(stars: number): this {
    expect(this.stars).toBe(stars);
    return this;
  }

  private givenLevel() {
    if (this.level === undefined) throw new RangeError('No level was given.');
    return this.level;
  }
}
