import type { AchievementCounters } from '../../domain/achievements/achievement-counters';
import type { GameId } from '../../domain/shared/game-id';
import type { ProgressOwner } from './progress-owner';

// Output port and repository of the achievement counters (classes.md decisions 52, 57 and 66,
// issues #363 and #467, part 3 of #277). It saves and gives back the whole root,
// `AchievementCounters`: the best count and the total of one game.
// The device keeps one set of counters per owner and game, as the progress does (ACH-11), so the
// owner and the game id find it. A use case reads the owner once with
// `ProgressRepository.owner()` and gives it to each call, so one operation never uses two keys.
// The counters are their own boundary, apart from `GameProgress`, so a save of the counters
// and a save of the progress never write the same saved text.
// `LocalAchievementCounterRepository` in layer 3 implements it over `KeyValueStore`.
export interface AchievementCounterRepository {
  // Gives back the saved counters of the game of `owner`, or `undefined` when it has none.
  load(owner: ProgressOwner, gameId: GameId): Promise<AchievementCounters | undefined>;
  // Saves the counters in place of the counters of their game that the repository holds for `owner`.
  save(owner: ProgressOwner, counters: AchievementCounters): Promise<void>;
}
