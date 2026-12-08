import { Settings, type Language } from '../ports/settings';
import type { SettingsStore } from '../ports/settings-store';
import type { SoundSwitch } from '../ports/sound-switch';
import { caughtError, FailureCode, Result } from '../result';
import type { UseCase } from '../use-case';

// The choice of the player (#645): a new language, a new muted flag, or both.
// A field that the request leaves out keeps its saved value.
export interface UpdateSettingsRequest {
  readonly language?: Language;
  readonly muted?: boolean;
}

// Saves the choice of the player on top of the saved settings (APP-FR-10, APP-FR-11, #163, #50,
// #645). The answer gives the whole settings back after the save.
// The request holds the choice only, so a choice never carries a stale copy of the other field.
// The calls run one after the other, so two choices that arrive before the first save ends both
// stay (SET-02).
// A device with nothing saved gives `Settings.initial`, and the choice goes on top of it.
// After the save it sets the sound from the muted flag.
// No exception leaves `execute()`, and a failed call does not stop the later calls.
// A store that cannot be read gives a `save-failed` failure, and the use case writes nothing,
// so the saved settings keep the field that the choice leaves out. A saved text that is not
// valid counts as nothing saved: the choice replaces it.
// A store that cannot be written gives a `save-failed` failure, and the sound stays as it was.
// A sound switch that throws after the save also gives a `save-failed` failure.
export class UpdateSettings implements UseCase<UpdateSettingsRequest, Settings> {
  // The end of the last call, so the next call starts after it. It never rejects.
  private last: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly settings: SettingsStore,
    private readonly sound: SoundSwitch,
  ) {}

  execute(request: UpdateSettingsRequest): Promise<Result<Settings>> {
    const answer = this.last.then(() => this.save(request));
    this.last = answer.then(
      () => undefined,
      () => undefined,
    );
    return answer;
  }

  // The saved settings. A saved text that is not valid (a `SyntaxError` or a `RangeError` of the
  // store) counts as nothing saved, so the choice replaces it, as before #645. Any other failure
  // of the read gives up the save: the stored value may still be good.
  private async savedOrNothing(): Promise<Settings | undefined> {
    try {
      return await this.settings.load();
    } catch (thrown) {
      if (thrown instanceof SyntaxError || thrown instanceof RangeError) return undefined;
      throw thrown;
    }
  }

  // Gives each failure as a `save-failed` answer.
  private async save(request: UpdateSettingsRequest): Promise<Result<Settings>> {
    try {
      const saved = (await this.savedOrNothing()) ?? Settings.initial;
      const withLanguage =
        request.language === undefined ? saved : saved.withLanguage(request.language);
      const settings =
        request.muted === undefined ? withLanguage : withLanguage.withMuted(request.muted);
      await this.settings.save(settings);
      settings.applyTo(this.sound);
      return Result.success(settings);
    } catch (thrown) {
      return Result.failure(caughtError(FailureCode.saveFailed, thrown));
    }
  }
}
