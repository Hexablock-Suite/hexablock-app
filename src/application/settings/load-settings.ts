import { Settings } from '../ports/settings';
import type { SettingsStore } from '../ports/settings-store';
import { Result } from '../result';
import type { UseCase } from '../use-case';

// Reads the settings of the device (APP-FR-10, APP-FR-11, #163). The composition root calls it
// before the first screen.
// A device with nothing saved gives `Settings.initial`: Spanish, not muted.
// A store that cannot be read gives the same answer, and so does a saved text that is not valid.
// So the app always has settings to start with. It writes nothing, so the saved text stays.
export class LoadSettings implements UseCase<void, Settings> {
  constructor(private readonly settings: SettingsStore) {}

  async execute(): Promise<Result<Settings>> {
    try {
      return Result.success((await this.settings.load()) ?? Settings.initial);
    } catch {
      return Result.success(Settings.initial);
    }
  }
}
