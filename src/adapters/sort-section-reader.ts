import { Color } from '../domain/engine/color';
import { RegionSize } from '../domain/engine/geometry/region-size';
import { Seed } from '../domain/engine/random/seed';
import type { ILevelReader, ILevelSection } from '../domain/progress/level-section';
import { Moves } from '../domain/shared/moves';
import { ColorStack } from '../domain/variants/hexa-sort/color-stack';
import { GoalCount } from '../domain/variants/hexa-sort/goal-count';
import type {
  SortLevelBuilder,
  SortLevelSource,
} from '../domain/variants/hexa-sort/sort-level-builder';
import { SortStarThreshold } from '../domain/variants/hexa-sort/sort-stars';
import { valueOf } from './delivered';
import { fieldsOf } from './level-fields';

const NO_SECTION = 'The section of a Sort level needs a radius, goals, a source and stars.';
const NO_ITEM = 'A Sort level needs one item or more in each list.';
const BAD_RADIUS = 'The radius of a Sort level needs a whole number of 1 or more.';
const BAD_GOALS = 'The goals of a Sort level need a number.';
const BAD_SOURCE = 'The source of a Sort level needs a seed and colors, or stacks.';
const BAD_COLOR = 'A color of a Sort level is a text.';
const BAD_STAR = 'A star of a Sort level needs a move count.';

// The reader of the section of a Hexa Sort level (DS-6, issues #167 and #525): the radius,
// the goals, the source and the stars. It gives each part to its step of `SortLevelBuilder`,
// in this order.
// It checks each field that it reads at runtime, because a level file has no compile-time types.
// It turns each number of the file into its domain class, which checks it, so no number reaches the builder.
// A value that it refuses goes into the error as its `cause` (issue #237).
export class SortSectionReader<TCoord> implements ILevelReader<SortLevelBuilder<TCoord>> {
  read(section: ILevelSection, builder: SortLevelBuilder<TCoord>): void {
    const { radius, goals, source, stars } = fieldsOf(
      valueOf<unknown>(section),
      ['radius', 'goals', 'source', 'stars'],
      (cause) => new RangeError(NO_SECTION, { cause }),
    );
    builder
      .withBoardSize(boardSizeOf(radius))
      .withGoals(goalsIn(goals))
      .withSource(sourceIn(source))
      .withStars(starsIn(stars));
  }
}

// The board holds every cell at distance `radius` or less from its center (DS-6).
// `HexTopology.region()` holds the cells at distance size - 1 or less, so the size is
// the radius plus 1, and the radius 2 gives 19 cells. The square and the triangle regions
// of the engine grow from a corner, so there the size gives the length of each side.
function boardSizeOf(radius: unknown): RegionSize {
  if (typeof radius !== 'number' || !Number.isSafeInteger(radius) || radius < 1) {
    throw new RangeError(BAD_RADIUS, { cause: radius });
  }
  return RegionSize.of(radius + 1);
}

// The goals are the count of stacks that the player clears to win.
function goalsIn(goals: unknown): GoalCount {
  if (typeof goals !== 'number') throw new RangeError(BAD_GOALS, { cause: goals });
  return GoalCount.of(goals);
}

// A level picks one kind of source (A4): a seed with its colors, or a list of stacks.
// Each stack lists its colors from the bottom tile to the top tile.
// A source of both kinds, or of no kind, throws a RangeError.
function sourceIn(source: unknown): SortLevelSource {
  const { seed, colors, stacks } = fieldsOf<'seed' | 'colors' | 'stacks'>(
    source,
    [],
    (cause) => new RangeError(BAD_SOURCE, { cause }),
  );
  if (stacks !== undefined && seed === undefined && colors === undefined) {
    return { stacks: listOf(stacks, (each) => ColorStack.of(listOf(each, colorOf))) };
  }
  if (stacks === undefined && typeof seed === 'number' && colors !== undefined) {
    return { seed: Seed.of(seed), colors: listOf(colors, colorOf) };
  }
  throw new RangeError(BAD_SOURCE, { cause: source });
}

// Each threshold holds a move count, from the first star up.
function starsIn(stars: unknown): readonly SortStarThreshold[] {
  return listOf(stars, (threshold) => {
    const { maxMoves } = fieldsOf(
      threshold,
      ['maxMoves'],
      (cause) => new RangeError(BAD_STAR, { cause }),
    );
    if (typeof maxMoves !== 'number') throw new RangeError(BAD_STAR, { cause: threshold });
    return SortStarThreshold.of(Moves.of(maxMoves));
  });
}

// The color that a name of the file names. `Color.of()` refuses a blank name.
function colorOf(name: unknown): Color {
  if (typeof name !== 'string') throw new RangeError(BAD_COLOR, { cause: name });
  return Color.of(name);
}

// The items of a JSON list of one item or more, each one turned by `item`.
// Any other value throws a RangeError with the value as `cause`.
function listOf<T>(value: unknown, item: (each: unknown) => T): readonly [T, ...T[]] {
  if (!Array.isArray(value) || value.length === 0) throw new RangeError(NO_ITEM, { cause: value });
  const [first, ...rest]: unknown[] = value;
  return [item(first), ...rest.map((each) => item(each))];
}
