import type { ProgressOwner } from '../application/ports/progress-owner';
import type { PendingScores } from '../application/ports/saved-game';
import type { GameId } from '../domain/shared/game-id';
import type { Score } from '../domain/shared/score';
import type { TopologyId } from '../domain/shared/topology-id';
import type { KeyValueStore } from './key-value-store';
import { pendingScoreIn, savedGameKey } from './saved-game-record';

// Adapter of the `PendingScores` port over the `KeyValueStore` (#529): it reads the record of the
// saved game of one game on each board figure of the app. It writes nothing. A record that cannot
// be read, or that holds no valid score, gives no score, and the other figures still give theirs.
export class LocalPendingScores implements PendingScores {
  constructor(
    private readonly store: KeyValueStore,
    private readonly figures: readonly TopologyId[],
  ) {}

  async pendingScoresOf(owner: ProgressOwner, gameId: GameId): Promise<readonly Score[]> {
    const scores = await Promise.all(
      this.figures.map((figure) => this.scoreAt(savedGameKey(owner, figure, gameId))),
    );
    return scores.filter((score) => score !== undefined);
  }

  private async scoreAt(key: string): Promise<Score | undefined> {
    try {
      const text = await this.store.get(key);
      return text === undefined ? undefined : pendingScoreIn(text);
    } catch {
      return undefined;
    }
  }
}
