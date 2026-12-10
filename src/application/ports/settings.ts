import type { SoundSwitch } from './sound-switch';

// A language of the texts of the app (APP-FR-11).
export type Language = 'es' | 'en';

// Each language of the app, in the order of the language control (#163).
export const LANGUAGES: readonly Language[] = ['es', 'en'];

// The settings of the player on this device (APP-FR-10, APP-FR-11, view 3.4, issue #163): the
// language of the texts and the muted flag of the sound. It is immutable: the object is frozen.
// Both fields are private (issue #520). An adapter of the edge receives them with `deliverTo()`
// (rule R-no-delivery-call).
export class Settings {
  // The settings of a device with nothing saved: Spanish, not muted.
  // The default does not read the language of the device.
  static readonly initial = new Settings('es', false);

  constructor(
    private readonly language: Language,
    private readonly muted: boolean,
  ) {
    Object.freeze(this);
  }

  // These settings with the language `language`. The muted flag does not change.
  withLanguage(language: Language): Settings {
    return new Settings(language, this.muted);
  }

  // These settings with the muted flag `muted`. The language does not change.
  withMuted(muted: boolean): Settings {
    return new Settings(this.language, muted);
  }

  // Mutes the sound of `sound`, or lets it play, as the muted flag says.
  applyTo(sound: SoundSwitch): void {
    sound.setMuted(this.muted);
  }

  // Gives the language and the muted flag to an adapter of the edge. No code of `src/domain/` or
  // `src/application/` calls it (rule R-no-delivery-call).
  deliverTo(receiver: SettingsReceiver): void {
    receiver.receive(this.language, this.muted);
  }
}

// The receiver of the two fields of the `Settings`: an adapter of the edge implements it.
export interface SettingsReceiver {
  receive(language: Language, muted: boolean): void;
}
