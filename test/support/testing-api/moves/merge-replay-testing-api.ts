import type { MoveResult } from '../../../../src/application/game/move-result';
import type { HexAxis, HexCoord } from '../../../../src/domain/engine/geometry/hex-topology';
import type { MergeTile } from '../../../../src/domain/variants/hexa-merge/merge-tile';
import type { Slide } from '../../../../src/domain/variants/hexa-merge/slide';
import { gameUseCases, valueOf } from '../../application/game-use-cases';
import { seededRandom } from '../../engine/step-random';
import { firstValidMove } from '../../engine/variant-game';
import { mergeFactory, mergeStateOf } from '../../variants/hexa-merge/merge-game';
import { TestingApi } from '../testing-api';
import { FIRST_MATCH } from './undo-move-testing-api';

type Slid = MoveResult<MergeTile, HexCoord, unknown>;

function openMerge(seed: number) {
  const factory = mergeFactory();
  return { factory, ...gameUseCases(factory, undefined, undefined, seededRandom(seed)) };
}

// One slide of a Merge game, its undo and the same slide again (issue #495).
export class MergeReplayTestingApi extends TestingApi<Slid> {
  private game: ReturnType<typeof openMerge> | undefined;
  private slide: Slide<HexAxis> | undefined;
  private firstPlay: Slid | undefined;

  givenAStartedGameWithTheSeed(seed: number): this {
    const game = openMerge(seed);
    this.game = game;
    return this.arrange(async () => {
      valueOf(await game.startGame.execute({}));
    });
  }

  // The first valid slide of the board. Its answer is kept for the comparison with the replay.
  givenASlideIsPlayed(): this {
    return this.arrange(async () => {
      const { factory, games } = this.opened();
      this.slide = firstValidMove(
        factory.createRules(),
        mergeStateOf(games.running().snapshot(), FIRST_MATCH),
      ) as Slide<HexAxis>;
      this.firstPlay = valueOf(await this.playTheSlide());
    });
  }

  givenTheSlideIsUndone(): this {
    return this.arrange(async () => {
      valueOf(await this.opened().undoMove.execute({}));
    });
  }

  whenTheSameSlideIsPlayed(): Promise<this> {
    return this.act(() => this.playTheSlide());
  }

  // The cells hold the new tile of the slide, so equal cells need the same draw of the tile source.
  thenTheCellsAndTheScoreAreThoseOfTheFirstPlay(): this {
    const { cells, score } = this.value();
    expect({ cells, score }).toEqual({
      cells: this.firstPlay?.cells,
      score: this.firstPlay?.score,
    });
    return this;
  }

  private playTheSlide() {
    if (this.slide === undefined) throw new RangeError('No given method played a slide.');
    return this.opened().applyMove.execute({ move: this.slide });
  }

  private opened() {
    if (this.game === undefined) throw new RangeError('No given method opened a game.');
    return this.game;
  }
}
