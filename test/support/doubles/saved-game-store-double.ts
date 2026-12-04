import { KeyValueStoreDouble } from './key-value-store-double';

// One write that the double holds. `reached` resolves with the value when the write arrives,
// and `release()` lets it end.
export interface HeldWrite {
  readonly reached: Promise<string>;
  release(): void;
}

// A read that the double holds. `release()` lets it end.
export interface HeldRead {
  release(): void;
}

// A double of the `KeyValueStore` for the saved game (#529). Besides the writes that fail as on a
// full disk, it refuses the writes or the reads of the keys that start with a prefix, or only the
// next read of one, and it can hold one write or one read, as a slow disk does.
export class SavedGameStoreDouble extends KeyValueStoreDouble {
  private refusedWrites: string | undefined;
  private refusedReads: string | undefined;
  private refusedNextRead: string | undefined;
  private heldRead: { prefix: string; released: Promise<void> } | undefined;
  private held: { prefix: string; wait: (value: string) => Promise<void> } | undefined;
  private readonly written: { key: string; value: string }[] = [];

  refuseWritesOf(prefix: string): void {
    this.refusedWrites = prefix;
  }

  acceptWrites(): void {
    this.refusedWrites = undefined;
  }

  refuseReadsOf(prefix: string): void {
    this.refusedReads = prefix;
  }

  refuseNextReadOf(prefix: string): void {
    this.refusedNextRead = prefix;
  }

  // Holds the next read of a key that starts with `prefix`.
  holdNextReadOf(prefix: string): HeldRead {
    let release: () => void = () => {};
    this.heldRead = { prefix, released: new Promise<void>((resolve) => (release = resolve)) };
    return { release };
  }

  // Holds the next write of a key that starts with `prefix`.
  holdNextWriteOf(prefix: string): HeldWrite {
    let arrive: (value: string) => void = () => {};
    let release: () => void = () => {};
    const reached = new Promise<string>((resolve) => (arrive = resolve));
    const released = new Promise<void>((resolve) => (release = resolve));
    this.held = {
      prefix,
      wait: (value) => {
        arrive(value);
        return released;
      },
    };
    return { reached, release };
  }

  override async get(key: string): Promise<string | undefined> {
    this.refuse(this.refusedReads, key);
    if (this.refusedNextRead !== undefined && key.startsWith(this.refusedNextRead)) {
      this.refusedNextRead = undefined;
      throw new Error('The disk refuses.');
    }
    const held = this.heldRead;
    if (held !== undefined && key.startsWith(held.prefix)) {
      this.heldRead = undefined;
      await held.released;
    }
    return super.get(key);
  }

  override async set(key: string, value: string): Promise<void> {
    this.refuse(this.refusedWrites, key);
    const held = this.held;
    if (held !== undefined && key.startsWith(held.prefix)) {
      this.held = undefined;
      await held.wait(value);
    }
    await super.set(key, value);
    this.written.push({ key, value });
  }

  // The value of each write that ended of a key that starts with `prefix`, in the order of arrival.
  writesOf(prefix: string): string[] {
    return this.written.filter(({ key }) => key.startsWith(prefix)).map(({ value }) => value);
  }

  override async remove(key: string): Promise<void> {
    this.refuse(this.refusedWrites, key);
    await super.remove(key);
  }

  private refuse(prefix: string | undefined, key: string): void {
    if (prefix !== undefined && key.startsWith(prefix)) throw new Error('The disk refuses.');
  }
}
