/** @jest-environment node */
import { LocalSettingsStore } from '../../src/adapters/local-settings-store';
import { Settings } from '../../src/application/ports/settings';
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
  await new UpdateSettings(new LocalSettingsStore(store), new SoundSwitchDouble()).execute(
    Settings.initial.withMuted(muted),
  );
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

describe('CompositionRoot sound', () => {
  it('should_play_no_sound_when_a_button_is_pressed_with_the_sound_off', async () => {
    const on = await loadedRoot(false);
    const off = await loadedRoot(true);

    on.root.tap();
    off.root.tap();

    expect(on.player.effects()).toEqual(['tap']);
    expect(off.player.effects()).toEqual([]);
  });

  it('should_play_the_cue_of_a_step_when_the_screen_hands_the_steps_to_the_root', async () => {
    const on = await loadedRoot(false);
    const off = await loadedRoot(true);
    const steps = [{ kind: 'snap', spaces: [], cue: 'place' }] as const;

    on.root.playCues(steps);
    off.root.playCues(steps);

    expect(on.player.effects()).toEqual(['place']);
    expect(off.player.effects()).toEqual([]);
  });
});
