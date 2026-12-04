import type { GameId } from '../../domain/shared/game-id';
import { pendingSyncOf, type PendingSync } from '../progress/pending-sync';
import type { SyncProgressRequest } from '../progress/sync-progress';
import type { Session } from '../ports/session';
import { Result } from '../result';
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
export interface SignedIn {
  readonly session: Session;
  readonly sync: PendingSync;
}

// The answer of `Register` and `Login` from `kept`, the answer of `keptSession()`.
// A failed sign-in gives its failure and no sync. With no `sync`, the pending sync sends nothing.
export function signedInWith(kept: Result<Session>, sync?: SignInSync): Result<SignedIn> {
  if (!kept.ok) return Result.failure(kept.error);
  return Result.success({
    session: kept.value,
    sync: sync === undefined ? noSync : pendingSyncOf(sync.syncProgress, sync.gameIds),
  });
}

// The pending sync of a root with no backend: it sends nothing.
const noSync: PendingSync = () => Promise.resolve(Result.success(undefined));
