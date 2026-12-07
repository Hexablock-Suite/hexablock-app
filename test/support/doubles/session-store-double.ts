import type { Session } from '../../../src/application/ports/session';
import type { SessionStore } from '../../../src/application/ports/session-store';
import { userIdOf } from '../application/session-parts';

const LOCKED = 'The secure storage is locked.';

// The one double of the `SessionStore` port (issue #495). It keeps the contract of the port:
// `clear()` forgets the token and keeps the owner, and `signOut()` forgets both.
export class SessionStoreDouble implements SessionStore {
  private session: Session | undefined;
  private userId: string | undefined;
  private readonly writes: Session[] = [];
  private readsLeft = Number.POSITIVE_INFINITY;
  private writesFail = false;
  private clearsFail = false;

  // Seeds the store with the session of a signed-in player. It is not a write of the code under test.
  keep(session: Session): void {
    this.session = session;
    this.userId = userIdOf(session);
  }

  // Makes each `read()` and `owner()` throw after `reads` more calls of the two.
  failReadsAfter(reads: number): void {
    this.readsLeft = reads;
  }

  failWrites(): void {
    this.writesFail = true;
  }

  failClears(): void {
    this.clearsFail = true;
  }

  read(): Promise<Session | undefined> {
    return this.reading(() => this.session);
  }

  owner(): Promise<string | undefined> {
    return this.reading(() => this.userId);
  }

  write(session: Session): Promise<void> {
    if (this.writesFail) return Promise.reject(new Error(LOCKED));
    this.writes.push(session);
    this.keep(session);
    return Promise.resolve();
  }

  clear(refused: Session): Promise<void> {
    if (this.clearsFail) return Promise.reject(new Error(LOCKED));
    if (this.session?.equals(refused)) this.session = undefined;
    return Promise.resolve();
  }

  signOut(): Promise<void> {
    this.session = undefined;
    this.userId = undefined;
    return Promise.resolve();
  }

  // The stored data, for the assertions of a Testing API. These reads never fail.
  keptSession(): Session | undefined {
    return this.session;
  }

  keptOwner(): string | undefined {
    return this.userId;
  }

  written(): readonly Session[] {
    return this.writes;
  }

  private reading<T>(value: () => T): Promise<T> {
    if (this.readsLeft <= 0) return Promise.reject(new Error(LOCKED));
    this.readsLeft -= 1;
    return Promise.resolve(value());
  }
}
