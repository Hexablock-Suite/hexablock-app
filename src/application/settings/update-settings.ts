import type { Settings } from '../ports/settings';
import type { SettingsStore } from '../ports/settings-store';
import type { SoundSwitch } from '../ports/sound-switch';
import { caughtError, FailureCode, Result } from '../result';
import type { UseCase } from '../use-case';

// Saves the settings that the player chooses (APP-FR-10, APP-FR-11, #163, #50).
// The request holds the whole new `Settings`, and the answer gives them back after the save.
// After the save it sets the sound from the muted flag.
// No exception leaves `execute()`. A store that cannot be written gives a `save-failed` failure,
// and the sound stays as it was.
export class UpdateSettings implements UseCase<Settings, Settings> {
  constructor(
    private readonly settings: SettingsStore,
    private readonly sound: SoundSwitch,
  ) {}

  async execute(request: Settings): Promise<Result<Settings>> {
    try {
      await this.settings.save(request);
    } catch (thrown) {
      return Result.failure(caughtError(FailureCode.saveFailed, thrown));
    }
    request.applyTo(this.sound);
    return Result.success(request);
  }
}
