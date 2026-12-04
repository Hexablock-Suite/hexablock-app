/** @jest-environment node */
import { LocalSettingsStore } from '../../src/adapters/local-settings-store';
import { Settings } from '../../src/application/ports/settings';
import type { Result } from '../../src/application/result';
import { LoadSettings } from '../../src/application/settings/load-settings';
import { UpdateSettings } from '../../src/application/settings/update-settings';
import { InMemoryKeyValueStore } from '../support/adapters/in-memory-key-value-store';
import { KeyValueStoreDouble } from '../support/doubles/key-value-store-double';

// Issue #163: `UpdateSettings` saves the settings of the player, and `LoadSettings` reads them
// (rules SET-01 to SET-03 of `docs/REQUIREMENTS.md`).
// The store of the device is the boundary: the real `LocalSettingsStore` runs over a store
// in memory.

const SPANISH_NOT_MUTED = { language: 'es', muted: false };
const ENGLISH_MUTED = new Settings('en', true);

// The two fields of the settings of a successful answer.
function fieldsOf(result: Result<Settings>) {
  if (!result.ok) throw new Error(`The use case failed with ${result.error.code}.`);
  let fields: { language: string; muted: boolean } | undefined;
  result.value.deliverTo({
    receive: (language, muted) => {
      fields = { language, muted };
    },
  });
  return fields;
}

// The settings that a new `LoadSettings` over a new `LocalSettingsStore` on `values` reads,
// as the app reads them after a restart.
async function loadedFrom(values: InMemoryKeyValueStore) {
  return fieldsOf(await new LoadSettings(new LocalSettingsStore(values)).execute());
}

// A store that cannot be read.
class UnreadableStore extends InMemoryKeyValueStore {
  override get(): Promise<string | undefined> {
    return Promise.reject(new Error('The storage is not available.'));
  }
}

describe('Settings', () => {
  it('should_load_english_when_a_new_store_reads_what_update_settings_saved', async () => {
    const values = new InMemoryKeyValueStore();

    await new UpdateSettings(new LocalSettingsStore(values)).execute(ENGLISH_MUTED);

    expect(await loadedFrom(values)).toEqual({ language: 'en', muted: true });
  });

  it('should_keep_the_muted_flag_when_the_language_changes', async () => {
    const values = new InMemoryKeyValueStore();
    const updateSettings = new UpdateSettings(new LocalSettingsStore(values));

    await updateSettings.execute(ENGLISH_MUTED.withLanguage('es'));

    expect(await loadedFrom(values)).toEqual({ language: 'es', muted: true });
  });

  it('should_load_spanish_and_not_muted_when_nothing_is_saved', async () => {
    expect(await loadedFrom(new InMemoryKeyValueStore())).toEqual(SPANISH_NOT_MUTED);
  });

  it('should_load_spanish_and_not_muted_when_the_store_cannot_be_read', async () => {
    expect(await loadedFrom(new UnreadableStore())).toEqual(SPANISH_NOT_MUTED);
  });

  it('should_load_spanish_and_not_muted_when_the_saved_text_is_not_valid', async () => {
    const texts = [
      'not JSON',
      '{"version":9,"language":"en","muted":true}',
      '{"version":1,"language":"fr","muted":true}',
      '{"version":1,"language":"en","muted":"yes"}',
    ];

    for (const text of texts) {
      const values = new InMemoryKeyValueStore();
      await values.set('settings', text);

      expect(await loadedFrom(values)).toEqual(SPANISH_NOT_MUTED);
    }
  });

  it('should_fail_with_save_failed_when_the_store_cannot_be_written', async () => {
    const values = new KeyValueStoreDouble();
    values.failWrites();

    const result = await new UpdateSettings(new LocalSettingsStore(values)).execute(ENGLISH_MUTED);

    expect(result).toMatchObject({
      ok: false,
      error: { code: 'save-failed', message: 'The disk is full.' },
    });
  });
});
