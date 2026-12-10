/** @jest-environment node */
import { ChooseLevelCopies } from '../../../src/domain/progress/choose-level-copies';
import type { LevelDefinition } from '../../../src/domain/progress/level-definition';
import { LevelId } from '../../../src/domain/progress/level-id';
import { delivered } from '../../support/engine/value-receiver';
import { fitLevelFile } from '../../support/variants/hexa-fit/fit-level-file';
import { levelDefinitionOf } from '../../../src/adapters/level-file-section';

// Issue #564: the domain service `ChooseLevelCopies` chooses the copy of each level that the
// player gets (LVL-12, LVL-13, DS-11, #307). The cases give it bundled copies, backend copies and
// the ids of unavailable backend levels, and read the levels and the unavailable ids it gives.

// A Fit level with the id `levelId`, the order `order` and the version `version`.
const fitLevel = (levelId: string, order: number, version = 1) =>
  levelDefinitionOf({ ...fitLevelFile(), levelId, order, version });

// The choice of the service.
const choose = (
  bundled: readonly LevelDefinition[],
  backend: readonly LevelDefinition[],
  unavailableOnBackend: readonly string[] = [],
) =>
  new ChooseLevelCopies().choose(
    bundled,
    backend,
    unavailableOnBackend.map((levelId) => LevelId.of(levelId)),
  );

// Whether `actual` holds the definitions of `expected`, in the same order.
function sameLevels(
  actual: readonly LevelDefinition[],
  expected: readonly LevelDefinition[],
): boolean {
  return (
    actual.length === expected.length &&
    expected.every((level, at) => actual[at]?.equals(level) === true)
  );
}

// The text of each id, in order.
const idsOf = (levelIds: readonly LevelId[]) => levelIds.map((levelId) => delivered(levelId));

describe('the choice of the copy of each level', () => {
  // LVL-12 (DS-11): the copy with the higher version wins, and it takes the place of the bundled
  // copy. The backend copy has another order, so a list that kept the bundled copy differs.
  it('should_take_the_backend_copy_when_its_version_is_higher', () => {
    const newer = fitLevel('fit-01', 7, 2);
    const second = fitLevel('fit-02', 2);

    const chosen = choose([fitLevel('fit-01', 1), second], [newer]);

    expect(sameLevels(chosen.levels, [newer, second])).toBe(true);
    expect(chosen.unavailable).toEqual([]);
  });

  // LVL-12 (DS-11): with an equal version the bundled copy stays, and an older copy never wins.
  it('should_keep_the_bundled_copy_when_the_backend_copy_has_the_same_or_a_lower_version', () => {
    const bundled = [fitLevel('fit-01', 1, 2), fitLevel('fit-02', 2, 3)];

    const chosen = choose(bundled, [fitLevel('fit-01', 5, 2), fitLevel('fit-02', 9, 1)]);

    expect(sameLevels(chosen.levels, bundled)).toBe(true);
    expect(chosen.unavailable).toEqual([]);
  });

  // LVL-13 (APP-FR-15): a backend that gives no level, as with the network off, leaves every
  // bundled level in its place.
  it('should_keep_every_bundled_level_when_the_backend_gives_no_level', () => {
    const bundled = [fitLevel('fit-01', 1), fitLevel('fit-02', 2), fitLevel('fit-03', 3)];

    const chosen = choose(bundled, []);

    expect(sameLevels(chosen.levels, bundled)).toBe(true);
    expect(chosen.unavailable).toEqual([]);
  });

  // DS-11: a level id that only the backend has adds a level after the bundled levels, also when
  // its order is lower.
  it('should_add_a_backend_level_after_the_bundled_ones_when_no_bundled_copy_exists', () => {
    const bundled = [fitLevel('fit-01', 1), fitLevel('fit-02', 2)];
    const added = fitLevel('fit-16', 1);

    const chosen = choose(bundled, [added]);

    expect(sameLevels(chosen.levels, [...bundled, added])).toBe(true);
    expect(chosen.unavailable).toEqual([]);
  });

  // #307: an unavailable backend level counts only when no bundled level has its id. A bundled
  // copy of an unavailable level wins, and it stays in the levels.
  it('should_keep_the_bundled_copy_when_the_backend_copy_is_unavailable', () => {
    const bundled = [fitLevel('fit-01', 1), fitLevel('fit-02', 2)];

    const chosen = choose(bundled, [], ['fit-02', 'fit-16']);

    expect(sameLevels(chosen.levels, bundled)).toBe(true);
    expect(idsOf(chosen.unavailable)).toEqual(['fit-16']);
  });
});
