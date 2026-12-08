import type { Session } from './session';

// Output port of the session (APP-FR-12, view 3.4, classes.md decision 18). `Register` and
// `Login` write the session through it, and `SyncProgress` and the leaderboards read it (D27, #46, #47).
// `SessionAspect` reads it before a use case that requires a session and clears it (#481).
// `LoadAccount` reads it for the account screen, and `SignOut` signs the player out (#462).
// It also keeps the owner of the local progress: the user id of the last signed-in player
// (#46, classes.md decision 66). The owner stays when the session is cleared, and a sign-out
// forgets it (OWN-03).
// `SessionManager` of layer 3 implements it over the secure storage of the device.
export interface SessionStore {
  // The kept session, or `undefined` when no player signed in, the session was cleared or the
  // player signed out.
  read(): Promise<Session | undefined>;
  // The user id of the last signed-in player, or `undefined` when no player signed in on this
  // device or the player signed out. A cleared session keeps it.
  owner(): Promise<string | undefined>;
  // Keeps the session in place of the kept one. Its user becomes the owner.
  write(session: Session): Promise<void>;
  // Forgets the token of the kept session and keeps its owner, only when the store still holds
  // `refused`. `SessionAspect` calls it when the backend refuses the token (#46, #481), so the next
  // screen asks the player to sign in, and the player keeps the progress of the account. A store
  // that holds another session, or no session, changes nothing: a player who signed in again during
  // the call keeps the new token (#479). The store compares and clears in one step, so the check
  // and the change stay in one place.
  clear(refused: Session): Promise<void>;
  // Forgets the whole kept record: the token and the owner (#462, OWN-03). Later play is
  // anonymous. A store with no record changes nothing.
  signOut(): Promise<void>;
}
