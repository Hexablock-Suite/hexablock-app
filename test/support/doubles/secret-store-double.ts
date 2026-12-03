import { InMemorySecretStore } from '../adapters/in-memory-secret-store';

// A double of the `SecretStore` (issue #495). It keeps values in memory. A Testing API can make
// each write reject, as a broken keychain does.
export class SecretStoreDouble extends InMemorySecretStore {
  private locked = false;

  failWrites(): void {
    this.locked = true;
  }

  override set(key: string, value: string): Promise<void> {
    if (this.locked) return Promise.reject(new Error('The keychain refuses the write.'));
    return super.set(key, value);
  }
}
