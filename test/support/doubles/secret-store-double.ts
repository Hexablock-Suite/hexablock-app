import { InMemorySecretStore } from '../adapters/in-memory-secret-store';

// A double of the `SecretStore` (issue #495). It keeps values in memory. A Testing API can make
// each write or each removal reject, as a broken keychain does, or only the next read (#620), or
// only the read after some reads that work (#619). It
// can also start other work just before a write, as two calls of the app that overlap do. And it
// can be a device with no secure storage, where each call rejects, as on the web build.
export class SecretStoreDouble extends InMemorySecretStore {
  private locked = false;
  private refusedNextRead = false;
  private readsBeforeRefusal: number | undefined;
  private missing = false;
  private removalsFail = false;
  private beforeWrite: (() => void) | undefined;

  failWrites(): void {
    this.locked = true;
  }

  refuseNextRead(): void {
    this.refusedNextRead = true;
  }

  // Lets the next `reads` reads work and refuses the one after them.
  refuseReadAfter(reads: number): void {
    this.readsBeforeRefusal = reads;
  }

  haveNoStorage(): void {
    this.missing = true;
  }

  failRemovals(): void {
    this.removalsFail = true;
  }

  // Runs `action` one time, when the next write starts and before it saves its value.
  beforeNextWrite(action: () => void): void {
    this.beforeWrite = action;
  }

  override isAvailable(): Promise<boolean> {
    return Promise.resolve(!this.missing);
  }

  override get(key: string): Promise<string | undefined> {
    if (this.readsBeforeRefusal === 0) {
      this.readsBeforeRefusal = undefined;
      this.refusedNextRead = true;
    } else if (this.readsBeforeRefusal !== undefined) this.readsBeforeRefusal -= 1;
    if (this.missing || this.refusedNextRead) {
      this.refusedNextRead = false;
      return Promise.reject(new Error('The keychain refuses the read.'));
    }
    return super.get(key);
  }

  override set(key: string, value: string): Promise<void> {
    const action = this.beforeWrite;
    this.beforeWrite = undefined;
    action?.();
    if (this.locked || this.missing) {
      return Promise.reject(new Error('The keychain refuses the write.'));
    }
    return super.set(key, value);
  }

  override remove(key: string): Promise<void> {
    if (this.removalsFail || this.missing) {
      return Promise.reject(new Error('The keychain refuses the removal.'));
    }
    return super.remove(key);
  }
}
