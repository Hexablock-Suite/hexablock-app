import { Settings } from '../ports/settings';
import type { SettingsStore } from '../ports/settings-store';
import type { SoundSwitch } from '../ports/sound-switch';
import { caughtError, FailureCode, Result } from '../result';
import type { UseCase } from '../use-case';

// Reads the settings of the device (APP-FR-10, APP-FR-11, #163, #50). The composition root calls
// it before the first screen. It sets the sound from the muted flag that it reads, so the stored
// value is in use before any sound plays.
// A device with nothing saved gives `Settings.initial`: Spanish, not muted.
// A store that cannot be read gives a `load-failed` failure, and so does a saved text that is not
// valid (#644). The failure keeps the cause, so the log tells a lost choice from a device with
// nothing saved. The sound still takes `Settings.initial`, so the app starts not muted (SET-01,
// SET-04), and the caller keeps `Settings.initial` too. The use case writes nothing, so the
// saved text stays. No exception leaves `execute()` for a failed read (decision 28).
export class LoadSettings implements UseCase<void, Settings> {
  constructor(
    private readonly settings: SettingsStore,
    private readonly sound: SoundSwitch,
  ) {}

  async execute(): Promise<Result<Settings>> {
    let settings: Settings;
    try {
      settings = (await this.settings.load()) ?? Settings.initial;
    } catch (thrown) {
      Settings.initial.applyTo(this.sound);
      return Result.failure(caughtError(FailureCode.loadFailed, thrown));
    }
    settings.applyTo(this.sound);
    return Result.success(settings);
  }
}
