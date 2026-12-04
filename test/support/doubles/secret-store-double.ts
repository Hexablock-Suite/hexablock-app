import { InMemorySecretStore } from '../adapters/in-memory-secret-store';

// A double of the `SecretStore` (issue #495). It keeps values in memory. A Testing API can make
// each write reject, as a broken keychain does, or only the next read (#620). It can also be a
// device with no secure storage, where each call rejects, as on the web build.
export class SecretStoreDouble extends InMemorySecretStore {
  private locked = false;
  private refusedNextRead = false;
  private missing = false;

  failWrites(): void {
    this.locked = true;
  }

  refuseNextRead(): void {
    this.refusedNextRead = true;
  }

  haveNoStorage(): void {
    this.missing = true;
  }

  override isAvailable(): Promise<boolean> {
    return Promise.resolve(!this.missing);
  }

  override get(key: string): Promise<string | undefined> {
    if (this.missing || this.refusedNextRead) {
      this.refusedNextRead = false;
      return Promise.reject(new Error('The keychain refuses the read.'));
    }
    return super.get(key);
  }

  override set(key: string, value: string): Promise<void> {
    if (this.locked || this.missing) {
      return Promise.reject(new Error('The keychain refuses the write.'));
    }
    return super.set(key, value);
  }
}
