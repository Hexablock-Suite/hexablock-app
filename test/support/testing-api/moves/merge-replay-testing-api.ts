import type { MoveResult } from '../../../../src/application/game/move-result';
import { Outcome } from '../../../../src/domain/engine/events/outcome';
import type { HexAxis, HexCoord } from '../../../../src/domain/engine/geometry/hex-topology';
import type { IPieceSource } from '../../../../src/domain/engine/random/piece-source';
import type { MergeSnapshot } from '../../../../src/domain/variants/hexa-merge/merge-state';
import type { MergeTile } from '../../../../src/domain/variants/hexa-merge/merge-tile';
import type { NewTile } from '../../../../src/domain/variants/hexa-merge/new-tile';
import type { Slide } from '../../../../src/domain/variants/hexa-merge/slide';
import { gameUseCases, valueOf } from '../../application/game-use-cases';
import { seededRandom } from '../../engine/step-random';
import { firstValidMove } from '../../engine/variant-game';
import { mergeFactory, mergeStateOf } from '../../variants/hexa-merge/merge-game';
import { TestingApi } from '../testing-api';
import { FIRST_MATCH } from './undo-move-testing-api';

type Photo = MergeSnapshot<MergeTile, HexCoord, HexAxis>;

// The next draws of a seeded source. The read is pure, so the source stays where it is.
// A `toEqual` on the source itself would never end, because the source is an endless iterator.
// A draw keeps its fields private (issue 210), so the list holds the draws themselves,
// and `toEqual` compares two draws by their fields.
function drawsOf(source: IPieceSource<NewTile<MergeTile>>): NewTile<MergeTile>[] {
  const draws: NewTile<MergeTile>[] = [];
  for (const draw of source) {
    draws.push(draw);
    if (draws.length === 8) break;
  }
  return draws;
}

function openMerge(seed: number) {
  const factory = mergeFactory();
  return { factory, ...gameUseCases(factory, undefined, undefined, seededRandom(seed)) };
}

// One slide of a Merge game, its undo and the same slide again (issue #495).
export class MergeReplayTestingApi extends TestingApi<MoveResult<MergeTile, HexCoord, unknown>> {
  private game: ReturnType<typeof openMerge> | undefined;
  private slide: Slide<HexAxis> | undefined;
  private beforePlay: Photo | undefined;
  private afterPlay: Photo | undefined;
  private afterUndo: Photo | undefined;

  givenAStartedGameWithTheSeed(seed: number): this {
    const game = openMerge(seed);
    this.game = game;
    return this.arrange(async () => {
      valueOf(await game.startGame.execute({}));
    });
  }

  async whenTheFirstValidSlideIsPlayed(): Promise<this> {
    await this.arranged();
    this.beforePlay = this.photo();
    this.slide = firstValidMove(
      this.opened().factory.createRules(),
      mergeStateOf(this.beforePlay, FIRST_MATCH),
    ) as Slide<HexAxis>;
    await this.whenTheSameSlideIsPlayed();
    this.afterPlay = this.photo();
    return this;
  }

  async whenTheSlideIsUndone(): Promise<this> {
    await this.act(() => this.opened().undoMove.execute({}));
    this.afterUndo = this.photo();
    return this;
  }

  whenTheSameSlideIsPlayed(): Promise<this> {
    const move = this.slide as Slide<HexAxis>;
    return this.act(() => this.opened().applyMove.execute({ move }));
  }

  thenTheSlideMovedTheTileSource(): this {
    expect(drawsOf(this.kept(this.afterPlay).tileSource())).not.toEqual(
      drawsOf(this.kept(this.beforePlay).tileSource()),
    );
    return this;
  }

  thenTheUndoPutTheTileSourceBack(): this {
    expect(drawsOf(this.kept(this.afterUndo).tileSource())).toEqual(
      drawsOf(this.kept(this.beforePlay).tileSource()),
    );
    return this;
  }

  thenTheUndoGivesTheBoardAndTheScoreOfTheStart(): this {
    const undone = valueOf(this.results()[1]);
    const before = this.kept(this.beforePlay);
    expect(undone.cells).toEqual(before.boardCopy().occupiedCells());
    expect([undone.score, undone.outcome]).toEqual([before.scoreSoFar(), Outcome.playing]);
    return this;
  }

  // The answer of the second play of the slide equals the answer of the first play.
  thenTheReplayGivesTheCellsAndTheScoreOfTheFirstPlay(): this {
    const first = valueOf(this.results()[0]);
    const replay = valueOf(this.results()[2]);
    expect(replay.cells).toEqual(first.cells);
    expect(replay.score).toEqual(first.score);
    return this;
  }

  private opened() {
    if (this.game === undefined) throw new RangeError('No given method opened a game.');
    return this.game;
  }

  private photo(): Photo {
    return this.opened().games.running().snapshot() as Photo;
  }

  private kept(photo: Photo | undefined): Photo {
    if (photo === undefined) throw new RangeError('No when method took this photo.');
    return photo;
  }
}
