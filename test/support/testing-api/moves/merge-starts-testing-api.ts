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
  private game: ReturnType<typeof openSeededMerge> | undefined;
  // The tiles of the start, then the tiles or the error code of each slide.
  private readonly shown: Shown[] = [];
  private shownByTheOther: Shown[] | undefined;

  // A started game that tried each slide of `slides`. A rejected slide keeps its answer too.
  givenAGameWithTheSeed(seed: number, slides: readonly Slide<HexAxis>[]): this {
    const game = openSeededMerge(seed);
    this.game = game;
    return this.arrange(async () => void this.shown.push(...(await playedOn(game, slides))));
  }

  // Another game that started and tried each slide of `slides`.
  givenAnotherGameWithTheSeed(seed: number, slides: readonly Slide<HexAxis>[]): this {
    return this.arrange(async () => {
      this.shownByTheOther = await playedOn(openSeededMerge(seed), slides);
    });
  }

  async whenASlideIsTried(move: Slide<HexAxis>): Promise<this> {
    await this.act(() => this.opened().applyMove.execute({ move }));
    this.shown.push(shownBy(this.result()));
    return this;
  }

  thenMoreAnswersShowTilesThan(count: number): this {
    expect(this.shown.filter((answer) => Array.isArray(answer)).length).toBeGreaterThan(count);
    return this;
  }

  thenItShowsTheSameGameAsTheOther(): this {
    expect(this.shownByTheOther).toBeDefined();
    expect(this.shown).toEqual(this.shownByTheOther);
    return this;
  }

  thenItShowsAnotherGameThanTheOther(): this {
    expect(this.shownByTheOther).toHaveLength(this.shown.length);
    expect(this.shown).not.toEqual(this.shownByTheOther);
    return this;
  }

  private opened() {
    if (this.game === undefined) throw new RangeError('No given method opened a game.');
    return this.game;
  }
}

// The tiles of an answer, or the error code of a failure.
type Shown = string[] | string;

function shownBy(result: Result<Started>): Shown {
  return result.ok ? tilesOf(result.value) : result.error.code;
}

function openSeededMerge(seed: number) {
  return gameUseCases(mergeFactory(), undefined, undefined, seededRandom(seed));
}

// Starts `game` and tries each slide of `slides`. It gives what each answer shows.
async function playedOn(
  game: ReturnType<typeof openSeededMerge>,
  slides: readonly Slide<HexAxis>[],
): Promise<Shown[]> {
  const shown: Shown[] = [tilesOf(valueOf(await game.startGame.execute({})))];
  for (const move of slides) shown.push(shownBy(await game.applyMove.execute({ move })));
  return shown;
}
