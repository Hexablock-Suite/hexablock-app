/** @jest-environment node */
import { HexGeometry } from '../../../../src/domain/engine/geometry/hex-geometry';
import { SortLevelBuilder } from '../../../../src/domain/variants/hexa-sort/sort-level-builder';
import { seededDraw, StepRandom } from '../../../support/engine/step-random';
import { Color } from '../../../../src/domain/engine/color';
import { RegionSize } from '../../../../src/domain/engine/geometry/region-size';
import { Seed } from '../../../../src/domain/engine/random/seed';
import { SquareGeometry } from '../../../../src/domain/engine/geometry/square-geometry';
import { GoalCount } from '../../../../src/domain/variants/hexa-sort/goal-count';
import { SortFactory } from '../../../../src/domain/variants/hexa-sort/sort-factory';
import { SortLevel } from '../../../../src/domain/variants/hexa-sort/sort-level';
import type { PlaceStack } from '../../../../src/domain/variants/hexa-sort/place-stack';
import type { SquareCoord } from '../../../../src/domain/engine/geometry/square-topology';
import { startVariant } from '../../../support/engine/variant-game';
import {
  names,
  placeFrom,
  type SortGame,
  stack,
  trayOf,
} from '../../../support/variants/hexa-sort/sort-game';
import { sortLevelFile } from '../../../support/variants/hexa-sort/sort-level-file';
import { LevelMother } from '../../../support/mothers/level-mother';
import { playMove } from '../../../support/engine/play-move';
import { ManualClock } from '../../../support/engine/manual-clock';
import { levelDefinitionOf } from '../../../../src/adapters/level-file-section';
import { SortSectionReader } from '../../../../src/adapters/sort-section-reader';

// The Sort factory creates the whole family of Hexa Sort (issue 99, classes.md decision 31).

// The tray of `engine` now and after each of `placements`.
function traysAfter(engine: SortGame, placements: PlaceStack<SquareCoord>[]): string[][][] {
  const trays = [trayOf(engine.snapshot())];
  for (const move of placements) {
    playMove(engine, move);
    trays.push(trayOf(engine.snapshot()));
  }
  return trays;
}

// The stacks of a new match of `factory`: the three stacks of the tray (#353) and the next nine
// of its source.
function stacksOfMatch<TCoord>(factory: SortFactory<TCoord>, draw = seededDraw(1)): string[][] {
  const photo = startVariant(factory, draw).engine.snapshot();
  const found = photo.trayStacks().map((slot) => names(slot));
  for (const offered of photo.pieceSource()) {
    found.push(names(offered));
    if (found.length === 12) break;
  }
  return found;
}

// The default Sort game: a level whose source draws from a new seed in each match (issue #417).
function eachMatchFactory(): SortFactory<SquareCoord> {
  const colors: [Color, ...Color[]] = [Color.of('red'), Color.of('blue'), Color.of('green')];
  return new SortFactory(
    new SquareGeometry(),
    SortLevel.seededEachMatch(RegionSize.of(2), GoalCount.of(5), colors),
    new ManualClock(),
  );
}

// The level that the builder makes from a level file of the hexagon.
function levelOf(file: ReturnType<typeof sortLevelFile>): SortLevel {
  return levelDefinitionOf(file).buildWith(
    new SortLevelBuilder(new HexGeometry()),
    new SortSectionReader(),
  );
}

// The level of the invented level file with `source` in place of its source.
function levelWithSource(source: object): SortLevel {
  return levelOf(LevelMother.withSectionField(sortLevelFile(), 'source', source));
}

describe('a new Hexa Sort game', () => {
  // APP-NFR-07: the randomness comes as a draw, so the same draw gives the same game.
  it('should_draw_the_same_stacks_twice_when_the_random_source_of_the_default_level_gives_one_draw', () => {
    const factory = eachMatchFactory();
    const random = new StepRandom([0.3]);

    const first = stacksOfMatch(factory, random.next());

    expect(stacksOfMatch(factory, random.next())).toEqual(first);
    expect(stacksOfMatch(eachMatchFactory(), random.next())).toEqual(first);
  });

  // A fixed level and a seeded level. The third placement empties the tray, so the tray takes
  // the next three stacks of the source.
  it.each([
    SortLevel.fixed(RegionSize.of(2), GoalCount.of(5), [
      stack('red'),
      stack('blue'),
      stack('green'),
      stack('yellow'),
      stack('red', 'blue'),
      stack('green', 'yellow'),
    ]),
    SortLevel.seeded(RegionSize.of(2), GoalCount.of(5), Seed.of(7), [
      Color.of('red'),
      Color.of('blue'),
      Color.of('green'),
    ]),
  ])(
    'should_offer_the_same_stacks_to_the_second_game_when_the_first_game_of_the_level_has_drawn_them',
    (level) => {
      const factory = new SortFactory(new SquareGeometry(), level, new ManualClock());
      const { engine: first } = startVariant(factory);
      const { engine: second } = startVariant(factory);
      const placements = [placeFrom(0, 0, 0), placeFrom(1, 1, 1), placeFrom(2, 1, 0)];

      const firstTrays = traysAfter(first, placements);

      expect(firstTrays.at(-1)).not.toEqual(firstTrays[0]);
      expect(traysAfter(second, placements)).toEqual(firstTrays);
      expect(traysAfter(startVariant(factory).engine, placements)).toEqual(firstTrays);
    },
  );
});

// A level file comes from outside the app, so the level checks the seed and the colors of it.
describe('a Hexa Sort level file', () => {
  it.each([1.5, -1, 2 ** 32, 2 ** 53])(
    'should_refuse_the_level_when_its_seed_is_not_an_unsigned_32_bit_integer',
    (seed) => {
      expect(() => levelWithSource({ seed, colors: ['red'] })).toThrow(
        new RangeError(`A seed must be an integer from 0 to 4294967295, not ${seed}.`),
      );
    },
  );

  it('should_offer_three_stacks_when_its_seed_is_the_largest_unsigned_32_bit_integer', () => {
    const level = levelWithSource({ seed: 0xffffffff, colors: ['red', 'green', 'blue'] });
    const { engine } = startVariant(new SortFactory(new HexGeometry(), level, new ManualClock()));

    expect(
      engine
        .snapshot()
        .trayStacks()
        .filter((slot) => names(slot).length > 0),
    ).toHaveLength(3);
  });

  it.each(['', ' '])('should_refuse_the_level_when_one_of_its_colors_has_no_name', (name) => {
    expect(() => levelWithSource({ stacks: [['red', name]] })).toThrow(
      new RangeError('A color needs a name.'),
    );
  });
});
