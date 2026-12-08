import { Session } from '../application/ports/session';
import type { SessionStore } from '../application/ports/session-store';
import { isObject, optionalTextIn } from './saved-json';
import type { SecretStore } from './secret-store';
import { onlyValue } from './delivered';

// The key of the session in the secure storage.
const KEY = 'session';
// The version of the saved shape. A new shape gets a new number, so a later app can tell
// an old saved session from a new one. Version 1 (#45) always has a token. Version 2 (#46) can keep
// the owner with no token. Version 3 (#462) adds the optional username. The manager reads the
// three and writes version 3.
const VERSION = 3;
const FIRST_VERSION = 1;
const OWNER_VERSION = 2;
const INVALID = 'The kept session is not valid.';
const UNKNOWN_VERSION = 'The kept session has a version that this app does not read.';
const NOT_JSON = 'The kept session is not JSON.';

// The saved session: the version of the shape, the id of the account, the bearer token and the
// username. A cleared session has no token and no username: the id of the account stays as the
// owner of the progress.
interface SavedSession {
  readonly version: number;
  readonly userId: string;
  readonly token?: string;
  readonly username?: string;
}

// A kept session: the owner of the progress, and the session when the token is still kept.
interface Kept {
  readonly owner: string;
  readonly session?: Session;
}

// Adapter of the `SessionStore` port over the secure storage of the device (APP-FR-12,
// classes.md decision 18, #45). It keeps the session as one JSON text under the key `session`
// of a `SecretStore`, so the token never goes to the plain storage of the progress.
// It lives in layer 3, as every adapter of a port does (#437). The driver of layer 4,
// `DeviceSecretStore`, holds the storage package. The composition root builds one manager
// and gives it to `Register`, `Login`, `LoadAccount`, `SignOut`, `SyncProgress` and
// `LocalProgressRepository` (single scope, decision 18). `clear()` forgets the token when the
// backend refuses it and the record still holds that session (#46, #479). It keeps the user id as the owner of the local progress (classes.md
// decision 66), so the player keeps the levels of the account. `write()` of another session changes
// the owner, and `signOut()` forgets the session and the owner (#462).
// A kept text that is not JSON throws a `SyntaxError` with a fixed message. The message of
// `JSON.parse` can quote the text, and so the token, so the manager does not pass it on.
// `write()`, `clear()` and `signOut()` change the record in turn, so two of them never overlap.
// `clear()` compares and forgets inside one turn, so no window stays between its read and its write.
// A kept session of another version or of the wrong shape throws a `RangeError`, and so does a
// blank token, user id or username. A session kept by #45 (version 1) or #46 (version 2) still
// reads, with no username.
export class SessionManager implements SessionStore {
  // The last change of the kept record. A new change waits for it.
  private lastChange: Promise<unknown> = Promise.resolve();

  constructor(private readonly secrets: SecretStore) {}

  async read(): Promise<Session | undefined> {
    return (await this.kept())?.session;
  }

  // A device with no secure storage keeps no session, so no player owns the progress there.
  // On a device with one, a read that fails rejects, so a caller can tell it from no player.
  async owner(): Promise<string | undefined> {
    if (!(await this.secrets.isAvailable())) return undefined;
    return (await this.kept())?.owner;
  }

  async write(session: Session): Promise<void> {
    const saved = onlyValue<SavedSession>((keep) =>
      session.deliverTo({
        receive: (token, userId, username) => keep({ version: VERSION, userId, token, username }),
      }),
    );
    await this.inTurn(() => this.secrets.set(KEY, JSON.stringify(saved)));
  }

  // Forgets the token and keeps the owner (#46), only when the record still holds `refused` (#479).
  // `SessionAspect` calls it when the backend refuses the token. A record with no token, with
  // another session or with a text that the manager cannot read stays as it is.
  clear(refused: Session): Promise<void> {
    return this.inTurn(() => this.forgetToken(refused));
  }

  // Forgets the whole record, so the device has no session and no owner (#462, OWN-03).
  signOut(): Promise<void> {
    return this.inTurn(() => this.secrets.remove(KEY));
  }

  // Runs `change` after the last change of the record ends, whatever its result. So a clear that
  // read the record never writes the owner back over a sign-out.
  private inTurn(change: () => Promise<void>): Promise<void> {
    const run = this.lastChange.then(change);
    this.lastChange = run.catch(() => undefined);
    return run;
  }

  private async forgetToken(refused: Session): Promise<void> {
    const kept = await this.kept().catch(() => undefined);
    if (kept?.session === undefined || !kept.session.equals(refused)) return;
    const saved: SavedSession = { version: VERSION, userId: kept.owner };
    await this.secrets.set(KEY, JSON.stringify(saved));
  }

  // The kept session and its owner, or `undefined` when no player signed in on this device.
  private async kept(): Promise<Kept | undefined> {
    const text = await this.secrets.get(KEY);
    if (text === undefined) return undefined;
    return keptOf(parsed(text));
  }
}

// The value of a kept JSON text. A text that is not JSON throws a `SyntaxError` that quotes no
// part of the text.
function parsed(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new SyntaxError(NOT_JSON);
  }
}

// The owner and the session of a kept JSON value. The constructor of `Session` checks each text.
// Version 1 needs a token. Versions 2 and 3 have no token after a clear. Only version 3 keeps a
// username.
function keptOf(data: unknown): Kept {
  if (!isObject(data)) throw new RangeError(INVALID);
  const { version } = data;
  if (version !== VERSION && version !== OWNER_VERSION && version !== FIRST_VERSION) {
    throw new RangeError(UNKNOWN_VERSION);
  }
  const token = optionalTextIn(data, 'token', INVALID);
  const userId = optionalTextIn(data, 'userId', INVALID);
  if (userId === undefined || userId.trim() === '') throw new RangeError(INVALID);
  if (token === undefined) {
    if (version === FIRST_VERSION) throw new RangeError(INVALID);
    return { owner: userId };
  }
  const username = version === VERSION ? optionalTextIn(data, 'username', INVALID) : undefined;
  return { owner: userId, session: new Session(token, userId, username) };
}
