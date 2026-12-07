/** @jest-environment node */
import { LocalSettingsStore } from '../../src/adapters/local-settings-store';
import { LoggingAspect } from '../../src/application/aspects/logging-aspect';
import type { Settings } from '../../src/application/ports/settings';
import type { Result } from '../../src/application/result';
import { LoadSettings } from '../../src/application/settings/load-settings';
import { UpdateSettings } from '../../src/application/settings/update-settings';
import { InMemoryKeyValueStore } from '../support/adapters/in-memory-key-value-store';
import { RecordingLogger } from '../support/application/recording-logger';
import { KeyValueStoreDouble } from '../support/doubles/key-value-store-double';
import { SoundSwitchDouble } from '../support/doubles/sound-switch-double';

// Issue #644: a failed read of the saved settings is a `load-failed` failure that the log keeps.
// Issue #163: `UpdateSettings` saves the settings of the player, and `LoadSettings` reads them
// (rules SET-01 to SET-03 of `docs/REQUIREMENTS.md`). Issue #50: both set the sound through the
// `SoundSwitch` port (rule SET-04).
// The store of the device is a boundary: the real `LocalSettingsStore` runs over a store
// in memory. The sound switch is the other boundary, so a double replaces it.

const SPANISH_NOT_MUTED = { language: 'es', muted: false };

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
async function loadedFrom(values: InMemoryKeyValueStore, sound = new SoundSwitchDouble()) {
  return fieldsOf(await new LoadSettings(new LocalSettingsStore(values), sound).execute());
}

// A new `UpdateSettings` over a new `LocalSettingsStore` on `values`.
function updateOver(values: InMemoryKeyValueStore, sound = new SoundSwitchDouble()) {
  return new UpdateSettings(new LocalSettingsStore(values), sound);
}

// A store that cannot be read.
class UnreadableStore extends InMemoryKeyValueStore {
  override get(): Promise<string | undefined> {
    return Promise.reject(new Error('The storage is not available.'));
  }
}

// A store that can be written but not read. `saved()` gives the text that it holds.
class UnreadableStoreDouble extends KeyValueStoreDouble {
  override get(): Promise<string | undefined> {
    return Promise.reject(new Error('The storage is not available.'));
  }
}

// A sound switch that throws on its first call and keeps each later value.
class SoundSwitchThatThrowsOnce extends SoundSwitchDouble {
  private thrown = false;

  override setMuted(muted: boolean): void {
    if (!this.thrown) {
      this.thrown = true;
      throw new Error('The sound is not available.');
    }
    super.setMuted(muted);
  }
}

describe('Settings', () => {
  it('should_load_english_when_a_new_store_reads_what_update_settings_saved', async () => {
    const values = new InMemoryKeyValueStore();

    await updateOver(values).execute({ language: 'en', muted: true });

    expect(await loadedFrom(values)).toEqual({ language: 'en', muted: true });
  });

  it('should_call_set_muted_with_true_when_update_settings_saves_the_mute', async () => {
    const sound = new SoundSwitchDouble();

    await updateOver(new InMemoryKeyValueStore(), sound).execute({ muted: true });

    expect(sound.received()).toEqual([true]);
  });

  it('should_load_muted_when_a_new_store_reads_the_saved_settings', async () => {
    const values = new InMemoryKeyValueStore();
    await updateOver(values).execute({ muted: true });
    const sound = new SoundSwitchDouble();

    expect(await loadedFrom(values, sound)).toEqual({ language: 'es', muted: true });
    expect(sound.received()).toEqual([true]);
  });

  it('should_keep_the_muted_flag_when_the_language_changes', async () => {
    const values = new InMemoryKeyValueStore();
    const updateSettings = updateOver(values);

    await updateSettings.execute({ muted: true });
    await updateSettings.execute({ language: 'es' });

    expect(await loadedFrom(values)).toEqual({ language: 'es', muted: true });
  });

  it('should_keep_the_muted_flag_when_a_language_choice_follows_before_the_first_save_ends', async () => {
    const values = new InMemoryKeyValueStore();
    const updateSettings = updateOver(values);

    await Promise.all([
      updateSettings.execute({ muted: true }),
      updateSettings.execute({ language: 'en' }),
    ]);

    expect(await loadedFrom(values)).toEqual({ language: 'en', muted: true });
  });

  it('should_keep_the_language_when_a_sound_choice_follows_before_the_first_save_ends', async () => {
    const values = new InMemoryKeyValueStore();
    const updateSettings = updateOver(values);

    await Promise.all([
      updateSettings.execute({ language: 'en' }),
      updateSettings.execute({ muted: true }),
    ]);

    expect(await loadedFrom(values)).toEqual({ language: 'en', muted: true });
  });

  it('should_answer_both_choices_when_two_choices_follow_before_the_first_save_ends', async () => {
    const updateSettings = updateOver(new InMemoryKeyValueStore());

    const [first, second] = await Promise.all([
      updateSettings.execute({ muted: true }),
      updateSettings.execute({ language: 'en' }),
    ]);

    expect([fieldsOf(first), fieldsOf(second)]).toEqual([
      { language: 'es', muted: true },
      { language: 'en', muted: true },
    ]);
  });

  it('should_load_spanish_and_not_muted_when_nothing_is_saved', async () => {
    expect(await loadedFrom(new InMemoryKeyValueStore())).toEqual(SPANISH_NOT_MUTED);
  });

  it('should_fail_with_load_failed_and_unmute_the_sound_when_the_store_cannot_be_read', async () => {
    const sound = new SoundSwitchDouble();

    const result = await new LoadSettings(
      new LocalSettingsStore(new UnreadableStore()),
      sound,
    ).execute();

    expect(result).toMatchObject({
      ok: false,
      error: { code: 'load-failed', message: 'The storage is not available.' },
    });
    expect(sound.received()).toEqual([false]);
  });

  it('should_fail_with_load_failed_and_unmute_the_sound_when_the_saved_text_is_not_valid', async () => {
    const texts = [
      'not JSON',
      '{"version":9,"language":"en","muted":true}',
      '{"version":1,"language":"fr","muted":true}',
      '{"version":1,"language":"en","muted":"yes"}',
    ];

    for (const text of texts) {
      const values = new InMemoryKeyValueStore();
      await values.set('settings', text);
      const sound = new SoundSwitchDouble();

      const result = await new LoadSettings(new LocalSettingsStore(values), sound).execute();

      expect(result).toMatchObject({ ok: false, error: { code: 'load-failed' } });
      expect(sound.received()).toEqual([false]);
    }
  });

  it('should_keep_the_saved_text_when_the_saved_text_is_not_valid_and_load_settings_fails', async () => {
    const values = new InMemoryKeyValueStore();
    await values.set('settings', 'not JSON');

    await new LoadSettings(new LocalSettingsStore(values), new SoundSwitchDouble()).execute();

    expect(await values.get('settings')).toBe('not JSON');
  });

  it('should_log_a_load_failed_failure_with_its_cause_when_the_store_cannot_be_read', async () => {
    const log = new RecordingLogger();
    const logged = new LoggingAspect(
      new LoadSettings(new LocalSettingsStore(new UnreadableStore()), new SoundSwitchDouble()),
      log,
      'LoadSettings',
    );

    await logged.execute(undefined);

    expect(log.entries).toHaveLength(1);
    expect(log.entries[0]).toMatchObject({
      useCase: 'LoadSettings',
      outcome: 'failure',
      error: { code: 'load-failed', message: 'The storage is not available.' },
    });
  });

  it('should_log_a_success_when_nothing_is_saved', async () => {
    const log = new RecordingLogger();
    const logged = new LoggingAspect(
      new LoadSettings(
        new LocalSettingsStore(new InMemoryKeyValueStore()),
        new SoundSwitchDouble(),
      ),
      log,
      'LoadSettings',
    );

    await logged.execute(undefined);

    expect(log.entries).toMatchObject([{ useCase: 'LoadSettings', outcome: 'success' }]);
  });

  it('should_save_a_later_choice_when_the_sound_switch_threw_on_an_earlier_choice', async () => {
    const values = new InMemoryKeyValueStore();
    const sound = new SoundSwitchThatThrowsOnce();
    const updateSettings = updateOver(values, sound);

    const [first, second] = await Promise.all([
      updateSettings.execute({ muted: true }),
      updateSettings.execute({ language: 'en' }),
    ]);

    expect(first).toMatchObject({
      ok: false,
      error: { code: 'save-failed', message: 'The sound is not available.' },
    });
    expect(fieldsOf(second)).toEqual({ language: 'en', muted: true });
    expect(await loadedFrom(values)).toEqual({ language: 'en', muted: true });
    expect(sound.received()).toEqual([true]);
  });

  it('should_fail_with_save_failed_and_write_nothing_when_the_store_cannot_be_read', async () => {
    const values = new UnreadableStoreDouble();
    const stored = JSON.stringify({ version: 1, language: 'en', muted: true });
    await values.set('settings', stored);
    const sound = new SoundSwitchDouble();

    const result = await updateOver(values, sound).execute({ muted: false });

    expect(result).toMatchObject({
      ok: false,
      error: { code: 'save-failed', message: 'The storage is not available.' },
    });
    expect(values.saved('settings')).toBe(stored);
    expect(sound.received()).toEqual([]);
  });

  it('should_replace_the_saved_text_with_the_choice_when_the_saved_text_is_not_valid', async () => {
    const values = new InMemoryKeyValueStore();
    await values.set('settings', 'not json');

    const result = await updateOver(values).execute({ language: 'en' });

    expect(fieldsOf(result)).toEqual({ language: 'en', muted: false });
    expect(await loadedFrom(values)).toEqual({ language: 'en', muted: false });
  });

  it('should_replace_the_saved_text_with_the_choice_when_the_saved_version_is_unknown', async () => {
    const values = new InMemoryKeyValueStore();
    await values.set('settings', JSON.stringify({ version: 9, language: 'en', muted: true }));

    const result = await updateOver(values).execute({ muted: false });

    expect(fieldsOf(result)).toEqual({ language: 'es', muted: false });
  });

  it('should_apply_the_choice_on_spanish_and_not_muted_when_nothing_is_saved', async () => {
    const values = new InMemoryKeyValueStore();

    const result = await updateOver(values).execute({ language: 'en' });

    expect(fieldsOf(result)).toEqual({ language: 'en', muted: false });
    expect(await loadedFrom(values)).toEqual({ language: 'en', muted: false });
  });

  it('should_fail_with_save_failed_when_the_store_cannot_be_written', async () => {
    const values = new KeyValueStoreDouble();
    values.failWrites();

    const sound = new SoundSwitchDouble();

    const result = await updateOver(values, sound).execute({ language: 'en', muted: true });

    expect(result).toMatchObject({
      ok: false,
      error: { code: 'save-failed', message: 'The disk is full.' },
    });
    expect(sound.received()).toEqual([]);
  });
});
