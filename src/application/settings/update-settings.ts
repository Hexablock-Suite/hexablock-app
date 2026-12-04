import type { Settings } from '../ports/settings';
import type { SettingsStore } from '../ports/settings-store';
import { caughtError, FailureCode, Result } from '../result';
import type { UseCase } from '../use-case';

// Saves the settings that the player chooses (APP-FR-10, APP-FR-11, #163).
// The request holds the whole new `Settings`, and the answer gives them back after the save.
// No exception leaves `execute()`. A store that cannot be written gives a `save-failed` failure.
export class UpdateSettings implements UseCase<Settings, Settings> {
  constructor(private readonly settings: SettingsStore) {}

  async execute(request: Settings): Promise<Result<Settings>> {
    try {
      await this.settings.save(request);
      return Result.success(request);
    } catch (thrown) {
      return Result.failure(caughtError(FailureCode.saveFailed, thrown));
    }
  }
}
