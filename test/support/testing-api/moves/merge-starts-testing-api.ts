import type { MoveResult } from '../../../../src/application/game/move-result';
import type { Result } from '../../../../src/application/result';
import type { HexAxis } from '../../../../src/domain/engine/geometry/hex-topology';
import { GameId } from '../../../../src/domain/shared/game-id';
import type { Slide } from '../../../../src/domain/variants/hexa-merge/slide';
import { gameUseCases, valueOf } from '../../application/game-use-cases';
import { seededRandom } from '../../engine/step-random';
import { mergeFactory } from '../../variants/hexa-merge/merge-game';
import { TestingApi } from '../testing-api';
import { tilesOf, tileValuesOf } from './merge-tiles';
import { movesRoot } from './root-wiring';

type Started = MoveResult<unknown, unknown>;

// Many starts of the Merge game that the composition root registers (issue #495).
export class RegisteredMergeStartsTestingApi extends TestingApi<Started> {
  private readonly game = movesRoot().gameUseCases(GameId.of('hexa-merge'));

  async whenGamesStart(count: number): Promise<this> {
    for (let start = 0; start < count; start += 1) {
      await this.act(() => this.game.startGame.execute({}));
    }
    return this;
  }

  thenEveryStartShowsTiles(count: number): this {
    expect(this.tileValuesOfTheStarts().every((values) => values.length === count)).toBe(true);
    return this;
  }

  thenTheTileValuesAcrossTheStartsAre(values: number[]): this {
    expect([...new Set(this.tileValuesOfTheStarts().flat())].sort()).toEqual(values);
    return this;
  }

  private tileValuesOfTheStarts(): number[][] {
    return this.results().map((result) => tileValuesOf(valueOf(result)));
  }
}

// What a new Merge game whose match picks one seed shows: the tiles of the start
// and the answer of each slide (issue #495).
export class SeededMergeGameTestingApi extends TestingApi<Started> {
  private game: ReturnType<SeededMergeGameTestingApi['open']> | undefined;

  givenAGameWithTheSeed(seed: number): this {
    this.game = this.open(seed);
    return this;
  }

  // Starts the game and then tries each slide. A rejected slide keeps its answer too.
  async whenTheGameStartsAndSlides(slides: readonly Slide<HexAxis>[]): Promise<this> {
    await this.act(() => this.opened().startGame.execute({}));
    for (const move of slides) {
      await this.act(() => this.opened().applyMove.execute({ move }));
    }
    return this;
  }

  thenMoreAnswersShowTilesThan(count: number): this {
    expect(this.shown().filter((answer) => Array.isArray(answer)).length).toBeGreaterThan(count);
    return this;
  }

  thenItShowsTheSameGameAs(other: SeededMergeGameTestingApi): this {
    expect(this.shown()).toEqual(other.shown());
    return this;
  }

  thenItShowsAnotherGameThan(other: SeededMergeGameTestingApi): this {
    expect(this.shown()).not.toEqual(other.shown());
    return this;
  }

  private open(seed: number) {
    return gameUseCases(mergeFactory(), undefined, undefined, seededRandom(seed));
  }

  private opened() {
    if (this.game === undefined) throw new RangeError('No given method opened a game.');
    return this.game;
  }

  // The tiles of the start, then the tiles or the error code of each slide.
  private shown(): (string[] | string)[] {
    const [start, ...slides]: Result<Started>[] = [...this.results()];
    return [
      tilesOf(valueOf(start as Result<Started>)),
      ...slides.map((result) => (result.ok ? tilesOf(result.value) : result.error.code)),
    ];
  }
}
