import { Settings } from '../ports/settings';
import type { SettingsStore } from '../ports/settings-store';

// The settings that the device holds (#163, #645). A device with nothing saved gives
// `Settings.initial`, and so does a store that cannot be read or a saved text that is not valid.
// `LoadSettings` starts from it, so the app always has settings. `UpdateSettings` does not use
// it: a failed read must not become `Settings.initial` and overwrite the saved settings.
export async function savedSettings(store: SettingsStore): Promise<Settings> {
  try {
    return (await store.load()) ?? Settings.initial;
  } catch {
    return Settings.initial;
  }
}
