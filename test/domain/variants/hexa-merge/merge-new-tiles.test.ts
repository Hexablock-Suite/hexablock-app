/** @jest-environment node */
import { Outcome } from '../../../../src/domain/engine/events/outcome';
import { phaseShownBy } from '../../../support/engine/phase-name';
import { hex, HexAxis } from '../../../../src/domain/engine/geometry/hex-topology';
import { SeededPieceSource } from '../../../../src/domain/engine/random/piece-source';
import type { RandomSource } from '../../../../src/domain/engine/random/random-source';
import { Seed } from '../../../../src/domain/engine/random/seed';
import { Chance } from '../../../../src/domain/variants/hexa-merge/chance';
import { MergeTile } from '../../../../src/domain/variants/hexa-merge/merge-tile';
import { mergeTileSource } from '../../../../src/domain/variants/hexa-merge/merge-tile-source';
import { NewTile } from '../../../../src/domain/variants/hexa-merge/new-tile';
import { SlideSense, Slide } from '../../../../src/domain/variants/hexa-merge/slide';
import {
  mergeGame,
  mergeState,
  values,
  type HexMergeState,
  mergeStateOf,
} from '../../../support/variants/hexa-merge/merge-game';
import { playMove } from '../../../support/engine/play-move';
import { TileAdded } from '../../../../src/domain/variants/hexa-merge/tile-added';
import { TilesSlid } from '../../../../src/domain/variants/hexa-merge/tiles-slid';

// The new tiles of Hexa Merge (statement §1.4, APP-NFR-07, issue #95).
// The tests play through `GameEngine.tryPlay()` and the rules contract, on the real hex geometry.
// They code against the proposal on issue #57, «Propuesta, pendiente del equipo»:
// a new tile is 2 with 0.9 and 4 with 0.1, on an empty cell, from one seeded source,
// and a cloned state gives the same new tile again.

type Game = ReturnType<typeof mergeGame>;
type MergePhoto = ReturnType<Game['engine']['snapshot']>;

// Plays the first valid slide of each turn, `turns` times, and keeps the photo after each one.
function playFirstSlides(game: Game, turns: number): MergePhoto[] {
  const photos: MergePhoto[] = [];
  for (let i = 0; i < turns; i += 1) {
    const [slide] = game.rules.validMoves(mergeStateOf(game.engine.snapshot()));
    if (slide === undefined) break;
    playMove(game.engine, slide);
    photos.push(game.engine.snapshot());
  }
  return photos;
}

// What the new tile of each of the first `turns` slides adds to the board: one tile and its value.
// A merge takes one tile away and keeps the sum of the values.
function addedBySlides(game: Game, turns: number): { tiles: number; value: number }[] {
  const photos = [game.engine.snapshot(), ...playFirstSlides(game, turns)].map((photo) => {
    const tiles = Object.values(values(photo));
    return {
      tiles: tiles.length,
      sum: tiles.reduce((total, value) => total + value, 0),
      merges: photo.mergedTiles().length,
    };
  });
  return photos.slice(1).map((after, turn) => {
    const before = photos[turn]!;
    return {
      tiles: after.tiles - before.tiles + after.merges,
      value: after.sum - before.sum,
    };
  });
}

function seeded(seed: number, fourChance?: Chance): HexMergeState {
  return mergeState([[hex(0, 0), 2]], 3, mergeTileSource(Seed.of(seed), fourChance));
}

describe('Merge new tiles', () => {
  // A new tile on a cell with a tile would leave the count of tiles as it was.
  it('should_put_one_new_tile_on_an_empty_cell_when_a_slide_is_accepted', () => {
    const slides = addedBySlides(mergeGame(seeded(1234)), 20);

    expect(slides.map(({ tiles }) => tiles)).toEqual(Array(20).fill(1));
  });

  it.each([
    { fourChance: 0, newTile: 2 },
    { fourChance: 1, newTile: 4 },
  ])(
    'should_draw_only_twos_or_only_fours_when_the_chance_of_a_four_is_zero_or_one',
    ({ fourChance, newTile }) => {
      const slides = addedBySlides(mergeGame(seeded(99, Chance.of(fourChance))), 10);

      expect(slides.map(({ value }) => value)).toEqual(Array(10).fill(newTile));
    },
  );
});

// Edge cases of the walkthrough of PR #111 (issue #120).
describe('Merge new tiles edge cases', () => {
  it('should_throw_and_draw_the_same_new_tile_on_a_retry_when_the_source_throws_once', () => {
    // The source lives in the state, and the rollback of `GameEngine.tryPlay()` covers each draw
    // (classes.md decisions 21 and 31). The failing draw reads the generator before it throws.
    // With seed 12 the first two numbers pick different empty cells,
    // so a draw that the rollback misses moves the new tile.
    function source(failOnce: boolean): SeededPieceSource<NewTile<MergeTile>> {
      let failed = !failOnce;
      return new SeededPieceSource(Seed.of(12), (random: RandomSource) => {
        const place = random.next();
        if (!failed) {
          failed = true;
          throw new Error('The source failed.');
        }
        return NewTile.of(place, MergeTile.of(2));
      });
    }
    const slide = Slide.of(HexAxis.q, SlideSense.forward);
    const reference = mergeGame(mergeState([[hex(0, 0), 2]], 3, source(false)));
    playMove(reference.engine, slide);
    const { engine } = mergeGame(mergeState([[hex(0, 0), 2]], 3, source(true)));

    expect(() => playMove(engine, slide)).toThrow('The source failed.');
    expect(phaseShownBy(engine, slide)).toBe('playing');
    expect(values(engine.snapshot())).toEqual({ '0,0': 2 });

    expect(playMove(engine, slide)).toBe(Outcome.playing);
    expect(Object.keys(values(engine.snapshot()))).toHaveLength(2);
    expect(values(engine.snapshot())).toEqual(values(reference.engine.snapshot()));
    // The retried slide merges nothing: it gives its `TilesSlid` and `TileAdded` events only (#293).
    expect(engine.takeEvents()).toEqual([expect.any(TilesSlid), expect.any(TileAdded)]);
  });
});
