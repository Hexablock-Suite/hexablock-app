import type { GameId } from '../../domain/shared/game-id';
import { FailureCode, Result } from '../result';
import type { UseCase } from '../use-case';
import type { SyncProgressRequest } from './sync-progress';

// A sync that a use case hands back and does not run (#46, #518, classes.md decision 66).
// The screen shows the answer of the use case first, so no screen waits for the network.
// Then the presenter runs this step and shows its answer.
// The answer is a success, or a `session-expired` failure when the backend refuses the token.
// Then the screen asks the player to sign in. Every other failed sync answers a success:
// the local progress keeps every result, the log keeps the failure, and the next save syncs again.
export type PendingSync = () => Promise<Result<void>>;

// The pending sync of the progress of each game of `gameIds`, in turn, through `syncProgress`.
// A refused token stops the round, because the next request sends the same token.
// A sync that throws counts as a failure that is not `session-expired`.
export function pendingSyncOf(
  syncProgress: UseCase<SyncProgressRequest, void>,
  gameIds: readonly GameId[],
): PendingSync {
  return async () => {
    for (const gameId of gameIds) {
      const result = await syncOf(syncProgress, gameId);
      if (result !== undefined) return result;
    }
    return Result.success(undefined);
  };
}

// The `session-expired` failure of the sync of one game, or `undefined` for any other answer.
async function syncOf(
  syncProgress: UseCase<SyncProgressRequest, void>,
  gameId: GameId,
): Promise<Result<void> | undefined> {
  try {
    const result = await syncProgress.execute({ gameId });
    if (result.ok || result.error.code !== FailureCode.sessionExpired) return undefined;
    return result;
  } catch {
    return undefined;
  }
}
