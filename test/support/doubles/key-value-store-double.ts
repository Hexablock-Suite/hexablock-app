import type { Session } from '../../../src/application/ports/session';
import type { GameId } from '../../../src/domain/shared/game-id';
import { InMemoryKeyValueStore } from '../adapters/in-memory-key-value-store';
import { userIdOf } from '../application/session-parts';
import { delivered } from '../engine/value-receiver';

// The key of the saved progress of `gameId`: of the account of `session`, or, with no session,
// of the progress played with no account.
export function progressKeyOf(gameId: GameId, session?: Session): string {
  const account = session === undefined ? '' : `${userIdOf(session)}:`;
  return `progress:${account}${delivered(gameId)}`;
}

// A double of the `KeyValueStore` (issue #495). It keeps values in memory. A Testing API reads a
// saved value with no `await`, and it can make each write reject, as a full disk does.
// It can also make each read reject (#474), as a store that cannot be opened does.
export class KeyValueStoreDouble extends InMemoryKeyValueStore {
  private readonly mirror = new Map<string, string>();
  private failure: Error | undefined;
  private failingKey: string | undefined;
  private readFailure: Error | undefined;
  private readonly writeLog: string[] = [];

  // Each write rejects, or only the writes of `key` when it is given (#473).
  failWrites(error: Error = new Error('The disk is full.'), key?: string): void {
    this.failure = error;
    this.failingKey = key;
  }

  // The writes work again (#473).
  allowWrites(): void {
    this.failure = undefined;
    this.failingKey = undefined;
  }

  failReads(error: Error = new Error('The store cannot be read.')): void {
    this.readFailure = error;
  }

  override get(key: string): Promise<string | undefined> {
    if (this.readFailure !== undefined) return Promise.reject(this.readFailure);
    return super.get(key);
  }

  override async set(key: string, value: string): Promise<void> {
    if (this.failure !== undefined && (this.failingKey === undefined || this.failingKey === key)) {
      throw this.failure;
    }
    await super.set(key, value);
    this.mirror.set(key, value);
    this.writeLog.push(key);
  }

  override async remove(key: string): Promise<void> {
    await super.remove(key);
    this.mirror.delete(key);
    this.writeLog.push(key);
  }

  // The key of each write and each remove that worked since the last `forgetWrites()` (#565).
  writtenKeys(): readonly string[] {
    return this.writeLog;
  }

  forgetWrites(): void {
    this.writeLog.length = 0;
  }

  saved(key: string): string | undefined {
    return this.mirror.get(key);
  }
}
