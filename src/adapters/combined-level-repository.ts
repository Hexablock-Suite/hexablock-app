import type { LevelRepository } from '../application/ports/level-repository';
import { ChooseLevelCopies } from '../domain/progress/choose-level-copies';
import type { LevelDefinition } from '../domain/progress/level-definition';
import type { LevelId } from '../domain/progress/level-id';
import type { GameId } from '../domain/shared/game-id';

// Adapter of the `LevelRepository` port that joins the bundled levels and the levels of the
// backend (APP-FR-15, A6, DS-11, #48, classes.md decision 68). It is a Composite: it implements
// the port over two repositories of the same port, and the composition root gives it
// `BundledLevelRepository` and `ApiLevelRepository`.
// - The bundled levels always come. A failure of the bundled repository rejects the call.
// - A failure of the backend repository counts as a backend with no level. So with the network
//   off, every bundled level lists and opens, and no use case fails with `list-failed`.
// - The adapter compares no version and picks no copy (#564). It reads the two sources and gives
//   their copies to the domain service `ChooseLevelCopies`, which holds the rule of DS-11 and
//   drops each unavailable backend level that has a bundled copy (#307).
// `LevelStatus.ofFigure()` orders the levels of a figure by the `order` of each copy, and its
// sort is stable: a bundled level comes before a backend level of the same order.
export class CombinedLevelRepository implements LevelRepository {
  constructor(
    private readonly bundled: LevelRepository,
    private readonly backend: LevelRepository,
  ) {}

  async list(gameId: GameId): Promise<LevelDefinition[]> {
    const { levels } = await this.chosen(gameId);
    return levels;
  }

  // The level of the game whose level id is `levelId` in the joined list, or `undefined`.
  async levelOf(gameId: GameId, levelId: LevelId): Promise<LevelDefinition | undefined> {
    const levels = await this.list(gameId);
    return levels.find((level) => level.levelId().equals(levelId));
  }

  // The unavailable levels of the bundled repository, then the unavailable backend levels that
  // the service keeps.
  async unavailable(gameId: GameId): Promise<LevelId[]> {
    const [ownUnavailable, { unavailable }] = await Promise.all([
      this.bundled.unavailable(gameId),
      this.chosen(gameId),
    ]);
    return [...ownUnavailable, ...unavailable];
  }

  // The choice of the domain service over the copies of the two sources. The service keeps no
  // state, so each call creates one.
  private async chosen(gameId: GameId) {
    const [bundled, backend, unavailableOnBackend] = await Promise.all([
      this.bundled.list(gameId),
      orNone(() => this.backend.list(gameId)),
      orNone(() => this.backend.unavailable(gameId)),
    ]);
    return new ChooseLevelCopies().choose(bundled, backend, unavailableOnBackend);
  }
}

// The list of `call`, or an empty list when `call` throws or rejects: the backend has no level.
async function orNone<T>(call: () => Promise<T[]>): Promise<T[]> {
  try {
    return await call();
  } catch {
    return [];
  }
}
