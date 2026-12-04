import { LANGUAGES, Settings, type Language } from '../application/ports/settings';
import type { SettingsStore } from '../application/ports/settings-store';
import { onlyValue } from './delivered';
import type { KeyValueStore } from './key-value-store';
import { isObject } from './saved-json';

// The key of the settings in the store.
const KEY = 'settings';
// The version of the saved shape. A new shape gets a new number, so a later app can tell
// old saved settings from new ones (epic #277).
const VERSION = 1;
const INVALID = 'The saved settings are not valid.';
const UNKNOWN_VERSION = 'The saved settings have a version that this app does not read.';

// The saved settings: the version of the shape, the language and the muted flag.
interface SavedSettings {
  readonly version: number;
  readonly language: Language;
  readonly muted: boolean;
}

// Adapter of the `SettingsStore` port over the local storage (classes.md decision 12, #163).
// It keeps the settings as one JSON text under the key `settings` of a `KeyValueStore`.
// The settings belong to the device, so the key names no user and no game.
// It reads the values of the settings with `deliverTo()` (rule R-no-delivery-call).
// A saved text that is not JSON throws a `SyntaxError`. Saved settings of another version,
// of the wrong shape or with an unknown language throw a `RangeError`.
// A load never writes, so the store keeps a saved text that the adapter cannot read.
export class LocalSettingsStore implements SettingsStore {
  constructor(private readonly store: KeyValueStore) {}

  async load(): Promise<Settings | undefined> {
    const text = await this.store.get(KEY);
    return text === undefined ? undefined : settingsOf(JSON.parse(text));
  }

  async save(settings: Settings): Promise<void> {
    const saved = onlyValue<SavedSettings>((keep) =>
      settings.deliverTo({
        receive: (language, muted) => keep({ version: VERSION, language, muted }),
      }),
    );
    await this.store.set(KEY, JSON.stringify(saved));
  }
}

// The settings from their saved JSON.
function settingsOf(data: unknown): Settings {
  if (!isObject(data)) throw new RangeError(INVALID);
  if (data.version !== VERSION) throw new RangeError(UNKNOWN_VERSION);
  const language = LANGUAGES.find((known) => known === data.language);
  if (language === undefined || typeof data.muted !== 'boolean') throw new RangeError(INVALID);
  return new Settings(language, data.muted);
}
