import { LocalSettingsStore } from '../../../../src/adapters/local-settings-store';
import { LoggingAspect } from '../../../../src/application/aspects/logging-aspect';
import type { Settings } from '../../../../src/application/ports/settings';
import type { Result } from '../../../../src/application/result';
import { LoadSettings } from '../../../../src/application/settings/load-settings';
import {
  UpdateSettings,
  type UpdateSettingsRequest,
} from '../../../../src/application/settings/update-settings';
import { RecordingLogger } from '../../application/recording-logger';
import { valueOf } from '../../application/game-use-cases';
import { KeyValueStoreDouble } from '../../doubles/key-value-store-double';
import { SoundSwitchDouble } from '../../doubles/sound-switch-double';
import { TestingApi } from '../testing-api';

// The key of the saved settings in the store of the device.
const SETTINGS_KEY = 'settings';

// The two fields of the settings of an answer.
interface Fields {
  readonly language: string;
  readonly muted: boolean;
}

// A sound switch that throws on its first call and keeps each later value.
class SoundSwitchThatThrowsOnce extends SoundSwitchDouble {
  private thrown = false;

  override setMuted(muted: boolean): void {
    if (!this.thrown) {
      this.thrown = true;
      throw new Error('The sound is not available.');
    }
    super.setMuted(muted);
  }
}

// The Testing API of `LoadSettings` and `UpdateSettings` over the real `LocalSettingsStore`
// (issues #50, #163, #644 and #708). Only the store of the device and the sound switch are
// doubles. A load builds a new `LocalSettingsStore` on the same store, as the app does after a
// restart.
export class SettingsTestingApi extends TestingApi<Settings> {
  private readonly values = new KeyValueStoreDouble();
  private readonly log = new RecordingLogger();
  private sound = new SoundSwitchDouble();
  private updateSettings: UpdateSettings | undefined;
  private batch: Result<Settings>[] = [];
  private kept: Result<Settings> | undefined;

  // The settings that an earlier run of the app saved. The sound of this run does not see it.
  givenSavedSettings(request: UpdateSettingsRequest): this {
    return this.arrange(async () => {
      const earlier = new UpdateSettings(this.settingsStore(), new SoundSwitchDouble());
      valueOf(await earlier.execute(request));
    });
  }

  // The text that the device holds as the saved settings, valid or not.
  givenSavedText(text: string): this {
    return this.arrange(() => this.values.set(SETTINGS_KEY, text));
  }

  // The store accepts a write but rejects each read.
  givenAStoreThatCannotBeRead(): this {
    return this.arrange(() => this.values.failReads(new Error('The storage is not available.')));
  }

  // The store rejects each write.
  givenAStoreThatCannotBeWritten(): this {
    return this.arrange(() => this.values.failWrites());
  }

  givenASoundSwitchThatThrowsOnce(): this {
    this.sound = new SoundSwitchThatThrowsOnce();
    return this;
  }

  whenThePlayerSaves(request: UpdateSettingsRequest): Promise<this> {
    return this.act(() => this.updater().execute(request));
  }

  // The second choice arrives before the first save ends. The answer of the first choice is the
  // answer of the call.
  whenTwoChoicesFollowBeforeTheFirstSaveEnds(
    first: UpdateSettingsRequest,
    second: UpdateSettingsRequest,
  ): Promise<this> {
    return this.act(async () => {
      this.batch = await Promise.all([
        this.updater().execute(first),
        this.updater().execute(second),
      ]);
      return this.batch[0];
    });
  }

  // A new `LoadSettings` over a new `LocalSettingsStore` reads the settings, as after a restart.
  whenTheSettingsAreLoaded(): Promise<this> {
    return this.act(() => this.loader().execute());
  }

  // The same read, with the logging aspect around the use case.
  whenTheSettingsAreLoadedAndLogged(): Promise<this> {
    const logged = new LoggingAspect(this.loader(), this.log, 'LoadSettings');
    return this.act(() => logged.execute(undefined));
  }

  // Reads what a new app run loads after the action. The sound of this run does not see the read.
  protected override async observe(): Promise<void> {
    this.kept = await this.loader(new SoundSwitchDouble()).execute();
  }

  thenTheSettingsAre(language: string, muted: boolean): this {
    expect(this.fieldsOf(this.result())).toEqual({ language, muted });
    return this;
  }

  // The settings that a new app run loads after the action.
  thenANewStoreLoads(language: string, muted: boolean): this {
    expect(this.fieldsOf(this.kept!)).toEqual({ language, muted });
    return this;
  }

  // The answer of each choice of the last `whenTwoChoicesFollowBeforeTheFirstSaveEnds`.
  thenTheAnswersHold(...expected: Fields[]): this {
    expect(this.batch.map((answer) => this.fieldsOf(answer))).toEqual(expected);
    return this;
  }

  thenTheSecondAnswerHolds(language: string, muted: boolean): this {
    expect(this.fieldsOf(this.batch[1])).toEqual({ language, muted });
    return this;
  }

  // Each value that a use case gave to the sound switch, in order.
  thenTheSoundIsSetTo(...values: boolean[]): this {
    expect(this.sound.received()).toEqual(values);
    return this;
  }

  thenTheSavedTextIs(text: string): this {
    expect(this.values.saved(SETTINGS_KEY)).toBe(text);
    return this;
  }

  thenTheLogHoldsOneFailure(code: string, message: string): this {
    expect(this.log.entries).toHaveLength(1);
    expect(this.log.entries[0]).toMatchObject({
      useCase: 'LoadSettings',
      outcome: 'failure',
      error: { code, message },
    });
    return this;
  }

  thenTheLogHoldsOneSuccess(): this {
    expect(this.log.entries).toMatchObject([{ useCase: 'LoadSettings', outcome: 'success' }]);
    return this;
  }

  // One `UpdateSettings` serves each save of this run, so its queue orders the calls.
  private updater(): UpdateSettings {
    this.updateSettings ??= new UpdateSettings(this.settingsStore(), this.sound);
    return this.updateSettings;
  }

  private loader(sound: SoundSwitchDouble = this.sound): LoadSettings {
    return new LoadSettings(this.settingsStore(), sound);
  }

  private settingsStore(): LocalSettingsStore {
    return new LocalSettingsStore(this.values);
  }

  private fieldsOf(result: Result<Settings>): Fields {
    if (!result.ok) throw new Error(`The use case failed with ${result.error.code}.`);
    let fields: Fields | undefined;
    result.value.deliverTo({
      receive: (language, muted) => {
        fields = { language, muted };
      },
    });
    if (fields === undefined) throw new RangeError('The settings gave no fields.');
    return fields;
  }
}
