/** @jest-environment node */
import { LocalSettingsStore } from '../../src/adapters/local-settings-store';
import { UpdateSettings } from '../../src/application/settings/update-settings';
import { CompositionRoot } from '../../src/infrastructure/composition-root';
import { InMemoryKeyValueStore } from '../support/adapters/in-memory-key-value-store';
import { RecordingLogger } from '../support/application/recording-logger';
import { RecordingSoundPlayer } from '../support/doubles/recording-sound-player';
import { SoundSwitchDouble } from '../support/doubles/sound-switch-double';
import { ManualClock } from '../support/engine/manual-clock';

// Issue #699: the root hands the presses of the buttons and the cues of the steps to the one
// `AudioManager`, which plays them under the one mute. The sound player is the boundary, so a
// recording player replaces it. The settings run over a store in memory, as the app reads them.

// A root over a store that holds the settings with the muted flag `muted`, after its `loadSettings()`.
async function loadedRoot(muted: boolean) {
  const store = new InMemoryKeyValueStore();
  await new UpdateSettings(new LocalSettingsStore(store), new SoundSwitchDouble()).execute({
    muted,
  });
  const player = new RecordingSoundPlayer();
  const root = new CompositionRoot({
    clock: new ManualClock(),
    logger: new RecordingLogger(),
    store,
    sounds: player,
  });
  await root.loadSettings();
  return { root, player };
}

// Issue #644: a root whose saved settings cannot be read.
class UnreadableStore extends InMemoryKeyValueStore {
  override get(): Promise<string | undefined> {
    return Promise.reject(new Error('The storage is not available.'));
  }
}

describe('CompositionRoot sound', () => {
  it('should_play_the_sound_and_log_the_failure_when_the_saved_settings_cannot_be_read', async () => {
    const player = new RecordingSoundPlayer();
    const logger = new RecordingLogger();
    const root = new CompositionRoot({
      clock: new ManualClock(),
      logger,
      store: new UnreadableStore(),
      sounds: player,
    });

    await root.loadSettings();
    root.tap();

    expect(player.effects()).toEqual(['tap']);
    expect(logger.entries).toMatchObject([
      { useCase: 'LoadSettings', outcome: 'failure', error: { code: 'load-failed' } },
    ]);
  });

  it('should_play_the_tap_sound_when_a_button_is_pressed_with_the_sound_on', async () => {
    const { root, player } = await loadedRoot(false);

    root.tap();

    expect(player.effects()).toEqual(['tap']);
  });

  it('should_play_no_sound_when_a_button_is_pressed_with_the_sound_off', async () => {
    const { root, player } = await loadedRoot(true);

    root.tap();

    expect(player.effects()).toEqual([]);
  });

  it('should_play_the_cue_of_a_step_when_the_screen_hands_the_steps_to_the_root', async () => {
    const { root, player } = await loadedRoot(false);

    root.playCues([{ kind: 'snap', spaces: [], cue: 'place' }]);

    expect(player.effects()).toEqual(['place']);
  });

  it('should_play_no_cue_when_the_screen_hands_the_steps_to_the_root_with_the_sound_off', async () => {
    const { root, player } = await loadedRoot(true);

    root.playCues([{ kind: 'snap', spaces: [], cue: 'place' }]);

    expect(player.effects()).toEqual([]);
  });
});
