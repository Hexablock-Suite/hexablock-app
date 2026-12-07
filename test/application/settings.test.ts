/** @jest-environment node */
import { SettingsTestingApi } from '../support/testing-api/settings/settings-testing-api';

// Issue #644: a failed read of the saved settings is a `load-failed` failure that the log keeps.
// Issue #163: `UpdateSettings` saves the settings of the player, and `LoadSettings` reads them
// (rules SET-01 to SET-03 of `docs/REQUIREMENTS.md`). Issue #50: both set the sound through the
// `SoundSwitch` port (rule SET-04).
// Issue #708: the cases call only `SettingsTestingApi`. It runs the real `LocalSettingsStore` over a
// store in memory. The sound switch is the other boundary, so a double replaces it.

describe('Settings', () => {
  it('should_load_english_when_a_new_store_reads_what_update_settings_saved', async () => {
    const api = new SettingsTestingApi();

    await api.whenThePlayerSaves({ language: 'en', muted: true });
    await api.whenTheSettingsAreLoaded();

    api.thenTheSettingsAre('en', true);
  });

  it('should_call_set_muted_with_true_when_update_settings_saves_the_mute', async () => {
    const api = await new SettingsTestingApi().whenThePlayerSaves({ muted: true });

    api.thenTheSoundIsSetTo(true);
  });

  it('should_load_muted_when_a_new_store_reads_the_saved_settings', async () => {
    const api = await new SettingsTestingApi()
      .givenSavedSettings({ muted: true })
      .whenTheSettingsAreLoaded();

    api.thenTheSettingsAre('es', true).thenTheSoundIsSetTo(true);
  });

  it('should_keep_the_muted_flag_when_the_language_changes', async () => {
    const api = new SettingsTestingApi();

    await api.whenThePlayerSaves({ muted: true });
    await api.whenThePlayerSaves({ language: 'es' });
    await api.whenTheSettingsAreLoaded();

    api.thenTheSettingsAre('es', true);
  });

  it('should_keep_the_muted_flag_when_a_language_choice_follows_before_the_first_save_ends', async () => {
    const api = new SettingsTestingApi();

    await api.whenTwoChoicesFollowBeforeTheFirstSaveEnds({ muted: true }, { language: 'en' });
    await api.whenTheSettingsAreLoaded();

    api.thenTheSettingsAre('en', true);
  });

  it('should_keep_the_language_when_a_sound_choice_follows_before_the_first_save_ends', async () => {
    const api = new SettingsTestingApi();

    await api.whenTwoChoicesFollowBeforeTheFirstSaveEnds({ language: 'en' }, { muted: true });
    await api.whenTheSettingsAreLoaded();

    api.thenTheSettingsAre('en', true);
  });

  it('should_answer_both_choices_when_two_choices_follow_before_the_first_save_ends', async () => {
    const api = await new SettingsTestingApi().whenTwoChoicesFollowBeforeTheFirstSaveEnds(
      { muted: true },
      { language: 'en' },
    );

    api.thenTheAnswersHold({ language: 'es', muted: true }, { language: 'en', muted: true });
  });

  it('should_load_spanish_and_not_muted_when_nothing_is_saved', async () => {
    const api = await new SettingsTestingApi().whenTheSettingsAreLoaded();

    api.thenTheSettingsAre('es', false);
  });

  it('should_fail_with_load_failed_and_unmute_the_sound_when_the_store_cannot_be_read', async () => {
    const api = await new SettingsTestingApi()
      .givenAStoreThatCannotBeRead()
      .whenTheSettingsAreLoaded();

    api
      .thenItFailsWith('load-failed')
      .thenTheFailureMessageIs('The storage is not available.')
      .thenTheSoundIsSetTo(false);
  });

  it('should_fail_with_load_failed_and_unmute_the_sound_when_the_saved_text_is_not_valid', async () => {
    const texts = [
      'not JSON',
      '{"version":9,"language":"en","muted":true}',
      '{"version":1,"language":"fr","muted":true}',
      '{"version":1,"language":"en","muted":"yes"}',
    ];

    for (const text of texts) {
      const api = await new SettingsTestingApi().givenSavedText(text).whenTheSettingsAreLoaded();

      api.thenItFailsWith('load-failed').thenTheSoundIsSetTo(false);
    }
  });

  it('should_keep_the_saved_text_when_the_saved_text_is_not_valid_and_load_settings_fails', async () => {
    const api = await new SettingsTestingApi()
      .givenSavedText('not JSON')
      .whenTheSettingsAreLoaded();

    api.thenItFailsWith('load-failed').thenTheSavedTextIs('not JSON');
  });

  it('should_log_a_load_failed_failure_with_its_cause_when_the_store_cannot_be_read', async () => {
    const api = await new SettingsTestingApi()
      .givenAStoreThatCannotBeRead()
      .whenTheSettingsAreLoadedAndLogged();

    api.thenTheLogHoldsOneFailure('load-failed', 'The storage is not available.');
  });

  it('should_log_a_success_when_nothing_is_saved', async () => {
    const api = await new SettingsTestingApi().whenTheSettingsAreLoadedAndLogged();

    api.thenTheLogHoldsOneSuccess();
  });

  it('should_save_a_later_choice_when_the_sound_switch_threw_on_an_earlier_choice', async () => {
    const api = new SettingsTestingApi().givenASoundSwitchThatThrowsOnce();

    await api.whenTwoChoicesFollowBeforeTheFirstSaveEnds({ muted: true }, { language: 'en' });

    api
      .thenItFailsWith('save-failed')
      .thenTheFailureMessageIs('The sound is not available.')
      .thenTheSecondAnswerHolds('en', true)
      .thenTheSoundIsSetTo(true);
    await api.whenTheSettingsAreLoaded();
    api.thenTheSettingsAre('en', true);
  });

  it('should_fail_with_save_failed_and_write_nothing_when_the_store_cannot_be_read', async () => {
    const stored = JSON.stringify({ version: 1, language: 'en', muted: true });
    const api = await new SettingsTestingApi()
      .givenSavedText(stored)
      .givenAStoreThatCannotBeRead()
      .whenThePlayerSaves({ muted: false });

    api
      .thenItFailsWith('save-failed')
      .thenTheFailureMessageIs('The storage is not available.')
      .thenTheSavedTextIs(stored)
      .thenTheSoundIsSetTo();
  });

  it('should_replace_the_saved_text_with_the_choice_when_the_saved_text_is_not_valid', async () => {
    const api = new SettingsTestingApi().givenSavedText('not json');

    await api.whenThePlayerSaves({ language: 'en' });
    api.thenTheSettingsAre('en', false);
    await api.whenTheSettingsAreLoaded();

    api.thenTheSettingsAre('en', false);
  });

  it('should_replace_the_saved_text_with_the_choice_when_the_saved_version_is_unknown', async () => {
    const api = await new SettingsTestingApi()
      .givenSavedText(JSON.stringify({ version: 9, language: 'en', muted: true }))
      .whenThePlayerSaves({ muted: false });

    api.thenTheSettingsAre('es', false);
  });

  it('should_apply_the_choice_on_spanish_and_not_muted_when_nothing_is_saved', async () => {
    const api = new SettingsTestingApi();

    await api.whenThePlayerSaves({ language: 'en' });
    api.thenTheSettingsAre('en', false);
    await api.whenTheSettingsAreLoaded();

    api.thenTheSettingsAre('en', false);
  });

  it('should_fail_with_save_failed_when_the_store_cannot_be_written', async () => {
    const api = await new SettingsTestingApi()
      .givenAStoreThatCannotBeWritten()
      .whenThePlayerSaves({ language: 'en', muted: true });

    api
      .thenItFailsWith('save-failed')
      .thenTheFailureMessageIs('The disk is full.')
      .thenTheSoundIsSetTo();
  });
});
