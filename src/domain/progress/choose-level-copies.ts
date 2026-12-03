import type { LevelDefinition } from './level-definition';
import type { LevelId } from './level-id';

// Service of layer 1 (classes.md decisions 52 and 68, #564). It chooses the copy of each level of a
// game that the player gets, from the bundled copies and the backend copies (DS-11, A6, APP-FR-15).
// - Every bundled level stays. A backend that gives no level leaves the bundled levels as they are.
// - When both sources hold a copy of one level, the backend copy takes the place of the bundled
//   copy only with a higher version. `LevelDefinition.replaces()` compares the two versions.
//   With an equal or a lower version, the bundled copy stays.
// - A backend level whose id no bundled level has comes after the bundled levels.
// - An unavailable backend level counts only when no bundled level has its id (#307). A bundled
//   copy of an unavailable level wins, and the player plays it.
// The service keeps no state and calls no repository. `CombinedLevelRepository` reads the two
// sources and gives it the copies.
export class ChooseLevelCopies {
  // The levels of the game, the bundled levels first, and the id of each unavailable backend
  // level that no bundled level has, in the order of `unavailableOnBackend`.
  choose(
    bundled: readonly LevelDefinition[],
    backend: readonly LevelDefinition[],
    unavailableOnBackend: readonly LevelId[],
  ): { levels: LevelDefinition[]; unavailable: LevelId[] } {
    const kept = bundled.map((copy) => backend.find((other) => other.replaces(copy)) ?? copy);
    const added = backend.filter((level) => !hasCopyOf(bundled, level.levelId()));
    const unavailable = unavailableOnBackend.filter((levelId) => !hasCopyOf(bundled, levelId));
    return { levels: [...kept, ...added], unavailable };
  }
}

// Whether `levels` holds a level with the id `levelId`.
function hasCopyOf(levels: readonly LevelDefinition[], levelId: LevelId): boolean {
  return levels.some((level) => level.levelId().equals(levelId));
}
