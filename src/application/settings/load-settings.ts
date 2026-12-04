import { Settings } from '../ports/settings';
import type { SettingsStore } from '../ports/settings-store';
import type { SoundSwitch } from '../ports/sound-switch';
import { Result } from '../result';
import type { UseCase } from '../use-case';

// Reads the settings of the device (APP-FR-10, APP-FR-11, #163, #50). The composition root calls
// it before the first screen. It sets the sound from the muted flag that it reads, so the stored
// value is in use before any sound plays.
// A device with nothing saved gives `Settings.initial`: Spanish, not muted.
// A store that cannot be read gives the same answer, and so does a saved text that is not valid.
// So the app always has settings to start with. It writes nothing, so the saved text stays.
export class LoadSettings implements UseCase<void, Settings> {
  constructor(
    private readonly settings: SettingsStore,
    private readonly sound: SoundSwitch,
  ) {}

  async execute(): Promise<Result<Settings>> {
    const settings = await this.saved();
    settings.applyTo(this.sound);
    return Result.success(settings);
  }

  private async saved(): Promise<Settings> {
    try {
      return (await this.settings.load()) ?? Settings.initial;
    } catch {
      return Settings.initial;
    }
  }
}
