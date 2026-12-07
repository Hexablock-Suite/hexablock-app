import type { Settings } from './settings';

// Output port of the settings (APP-FR-10, APP-FR-11, view 3.4, classes.md decision 12, #163).
// `LoadSettings` and `UpdateSettings` read and write the settings of the device through it.
// `LocalSettingsStore` of layer 3 implements it over `KeyValueStore`.
export interface SettingsStore {
  // The saved settings, or `undefined` when the device has none.
  // A saved text that this app cannot read throws a `SyntaxError` or a `RangeError`: `UpdateSettings`
  // replaces such a text, and any other failure of the read gives up its save.
  load(): Promise<Settings | undefined>;
  // Saves the settings in place of the saved ones.
  save(settings: Settings): Promise<void>;
}
