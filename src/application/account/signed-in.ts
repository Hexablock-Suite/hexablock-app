import type { GameId } from '../../domain/shared/game-id';
import { pendingSyncOf, type PendingSync } from '../progress/pending-sync';
import type { SyncProgressRequest } from '../progress/sync-progress';
import type { Session } from '../ports/session';
import { Result, type UseCaseError } from '../result';
import type { KeptSession } from './kept-session';
import type { UseCase } from '../use-case';

// The sync after a sign-in (#46, #518, D27): `SyncProgress` and the id of each registered game.
export interface SignInSync {
  readonly syncProgress: UseCase<SyncProgressRequest, void>;
  readonly gameIds: readonly GameId[];
}

// The answer of a successful sign-up or sign-in (APP-FR-12, APP-FR-13): the session that the store
// keeps, and the pending sync of every game (SYN-08). The presenter shows the signed-in player
// first and runs the sync after it. The sync stops at a refused token. Any other failed sync keeps
// the player signed in.
// `failedDeliveries` exists only when a merge of the anonymous progress, or a move of an anonymous
// saved game (#532), failed after the session was kept (#473, ACC-04). It holds one `save-failed`
// error for each failed merge or move, and
// `LoggingAspect` writes them. The next sync merges again.
export interface SignedIn {
  readonly session: Session;
  readonly sync: PendingSync;
  readonly failedDeliveries?: readonly UseCaseError[];
}

// The answer of `Register` and `Login` from `kept`, the answer of `keptSession()`. A kept session
// with failed merges is a success that lists them.
// A failed sign-in gives its failure and no sync. With no `sync`, the pending sync sends nothing.
export function signedInWith(kept: Result<KeptSession>, sync?: SignInSync): Result<SignedIn> {
  if (!kept.ok) return Result.failure(kept.error);
  return Result.success({
    ...kept.value,
    sync: sync === undefined ? noSync : pendingSyncOf(sync.syncProgress, sync.gameIds),
  });
}

// The pending sync of a root with no backend: it sends nothing.
const noSync: PendingSync = () => Promise.resolve(Result.success(undefined));
